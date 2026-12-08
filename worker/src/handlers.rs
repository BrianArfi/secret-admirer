use crate::logic::*;
use crate::replies::{reply_for, InboundResult};
use crate::rt::*;
use serde::Deserialize;
use serde_json::{json, Value};
use wasm_bindgen::JsValue;
use worker::*;

const WA_NUMBER: &str = "628971435924";
const CODE_TTL_MIN: f64 = 15.0;
const SESSION_TTL_DAYS: f64 = 30.0;
const DEMO_LIMIT_PER_HOUR: i64 = 20;

pub struct ApiError {
    status: u16,
    code: &'static str,
}

fn err(status: u16, code: &'static str) -> ApiError {
    ApiError { status, code }
}

impl From<worker::Error> for ApiError {
    fn from(e: worker::Error) -> Self {
        console_error!("internal error: {}", e);
        err(500, "internal")
    }
}

type Api = std::result::Result<Response, ApiError>;

fn json_resp(status: u16, v: Value) -> Api {
    Ok(Response::from_json(&v)?.with_status(status))
}

fn s(x: &str) -> JsValue {
    JsValue::from_str(x)
}

fn opt(x: &Option<String>) -> JsValue {
    match x {
        Some(v) => s(v),
        None => JsValue::NULL,
    }
}

async fn first<T: for<'de> Deserialize<'de>>(db: &D1Database, sql: &str, args: &[JsValue]) -> Result<Option<T>> {
    db.prepare(sql).bind(args)?.first::<T>(None).await
}

async fn all<T: for<'de> Deserialize<'de>>(db: &D1Database, sql: &str, args: &[JsValue]) -> Result<Vec<T>> {
    db.prepare(sql).bind(args)?.all().await?.results::<T>()
}

/// Run a write; returns the number of changed rows.
async fn run(db: &D1Database, sql: &str, args: &[JsValue]) -> Result<usize> {
    let r = db.prepare(sql).bind(args)?.run().await?;
    Ok(r.meta()?.and_then(|m| m.changes).unwrap_or(0))
}

#[derive(Deserialize)]
struct UserRow {
    id: String,
    phone: String,
    name: Option<String>,
    gender: Option<String>,
    is_demo: i64,
}

impl UserRow {
    fn to_json(&self) -> Value {
        json!({ "id": self.id, "phone": self.phone, "name": self.name, "gender": self.gender, "isDemo": self.is_demo != 0 })
    }
}

#[derive(Deserialize)]
struct NiatRow {
    id: String,
    to_phone: String,
    label: Option<String>,
    status: String,
    invite_token: String,
    created_at: String,
}

impl NiatRow {
    fn to_json(&self) -> Value {
        json!({ "id": self.id, "toPhone": self.to_phone, "label": self.label, "status": self.status,
                "inviteToken": self.invite_token, "createdAt": self.created_at })
    }
}

const USER_COLS: &str = "id, phone, name, gender, is_demo";
const NIAT_COLS: &str = "id, to_phone, label, status, invite_token, created_at";

pub async fn handle(mut req: Request, env: Env) -> Response {
    let res = route(&mut req, &env).await;
    match res {
        Ok(r) => r,
        Err(e) => Response::from_json(&json!({ "error": e.code }))
            .map(|r| r.with_status(e.status))
            .unwrap_or_else(|_| Response::error("internal", 500).unwrap()),
    }
}

async fn route(req: &mut Request, env: &Env) -> Api {
    let url = req.url()?;
    let path = url.path().trim_end_matches('/').to_string();
    let method = req.method();
    let db = env.d1("DB")?;
    let segs: Vec<&str> = path.trim_start_matches('/').split('/').collect();

    match (segs.as_slice(), &method) {
        (["api", "auth", "start"], Method::Post) => auth_start(&db).await,
        (["api", "auth", "status"], Method::Get) => {
            let pid = url.query_pairs().find(|(k, _)| k == "pendingId").map(|(_, v)| v.to_string()).unwrap_or_default();
            auth_status(&db, &pid).await
        }
        (["api", "auth", "logout"], Method::Post) => {
            let token = bearer(req).ok_or(err(401, "unauthorized"))?;
            let _ = auth(&db, req).await?;
            run(&db, "DELETE FROM sessions WHERE token_hash = ?", &[s(&sha256_hex(&token))]).await?;
            json_resp(200, json!({ "ok": true }))
        }
        (["api", "internal", "wa-inbound"], Method::Post) => wa_inbound(req, env, &db).await,
        (["api", "demo", "start"], Method::Post) => demo_start(req, &db).await,
        (["api", "me"], Method::Get) => {
            let u = auth(&db, req).await?;
            me_get(&db, &u).await
        }
        (["api", "me"], Method::Put) => {
            let u = auth(&db, req).await?;
            me_put(req, &db, &u).await
        }
        (["api", "niat"], Method::Post) => {
            let u = auth(&db, req).await?;
            niat_add(req, &db, &u).await
        }
        (["api", "niat", id], Method::Delete) => {
            let u = auth(&db, req).await?;
            niat_delete(&db, &u, id).await
        }
        (["api", "block"], Method::Post) => {
            let u = auth(&db, req).await?;
            block(req, &db, &u).await
        }
        (["api", "invite", token], Method::Get) => {
            let row: Option<Value> = first(
                &db,
                "SELECT 1 AS ok FROM niat WHERE invite_token = ? AND status = 'active'",
                &[s(token)],
            )
            .await?;
            json_resp(200, json!({ "valid": row.is_some() }))
        }
        (["api", "auth", "start"] | ["api", "auth", "status"] | ["api", "auth", "logout"]
        | ["api", "internal", "wa-inbound"] | ["api", "demo", "start"] | ["api", "me"]
        | ["api", "niat"] | ["api", "niat", _] | ["api", "block"] | ["api", "invite", _], _) => {
            Err(err(405, "method_not_allowed"))
        }
        _ => Err(err(404, "not_found")),
    }
}

fn bearer(req: &Request) -> Option<String> {
    let h = req.headers().get("Authorization").ok().flatten()?;
    let t = h.strip_prefix("Bearer ")?.trim();
    if t.is_empty() {
        None
    } else {
        Some(t.to_string())
    }
}

async fn auth(db: &D1Database, req: &Request) -> std::result::Result<UserRow, ApiError> {
    let token = bearer(req).ok_or(err(401, "unauthorized"))?;
    let row: Option<UserRow> = first(
        db,
        "SELECT u.id, u.phone, u.name, u.gender, u.is_demo FROM sessions s JOIN users u ON u.id = s.user_id \
         WHERE s.token_hash = ? AND s.expires_at > ?",
        &[s(&sha256_hex(&token)), s(&now_iso())],
    )
    .await?;
    row.ok_or(err(401, "unauthorized"))
}

async fn body<T: for<'de> Deserialize<'de>>(req: &mut Request) -> std::result::Result<T, ApiError> {
    req.json::<T>().await.map_err(|_| err(400, "invalid_body"))
}

async fn new_session(db: &D1Database, user_id: &str) -> Result<String> {
    let token = random_hex(32);
    run(
        db,
        "INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        &[s(&sha256_hex(&token)), s(user_id), s(&now_iso()), s(&iso_in_days(SESSION_TTL_DAYS))],
    )
    .await?;
    Ok(token)
}

// ---------- auth ----------

async fn auth_start(db: &D1Database) -> Api {
    let expires = iso_in_minutes(CODE_TTL_MIN);
    for _ in 0..8 {
        let mut b = [0u8; 6];
        random_bytes(&mut b);
        let code = code_from_bytes(&b);
        let pending_id = random_hex(16);
        let r = run(
            db,
            "INSERT INTO verifications (pending_id, code, status, user_id, created_at, expires_at) \
             VALUES (?, ?, 'pending', NULL, ?, ?)",
            &[s(&pending_id), s(&code), s(&now_iso()), s(&expires)],
        )
        .await;
        match r {
            Ok(_) => {
                return json_resp(
                    200,
                    json!({
                        "pendingId": pending_id,
                        "code": code,
                        "waNumber": WA_NUMBER,
                        "waLink": format!("https://wa.me/{WA_NUMBER}?text={code}"),
                        "expiresAt": expires,
                    }),
                )
            }
            Err(e) if e.to_string().contains("UNIQUE") => continue, // code collision, retry
            Err(e) => return Err(e.into()),
        }
    }
    Err(err(500, "internal"))
}

#[derive(Deserialize)]
struct VerRow {
    status: String,
    user_id: Option<String>,
    expires_at: String,
}

async fn auth_status(db: &D1Database, pending_id: &str) -> Api {
    let v: Option<VerRow> = first(
        db,
        "SELECT status, user_id, expires_at FROM verifications WHERE pending_id = ?",
        &[s(pending_id)],
    )
    .await?;
    let Some(v) = v else {
        return json_resp(200, json!({ "status": "expired" }));
    };
    match v.status.as_str() {
        "pending" => {
            if v.expires_at < now_iso() {
                json_resp(200, json!({ "status": "expired" }))
            } else {
                json_resp(200, json!({ "status": "pending" }))
            }
        }
        "verified" => {
            // Claim atomically so two concurrent polls cannot both get a token.
            let changed = run(
                db,
                "UPDATE verifications SET status = 'consumed' WHERE pending_id = ? AND status = 'verified'",
                &[s(pending_id)],
            )
            .await?;
            if changed == 0 {
                return json_resp(200, json!({ "status": "consumed" }));
            }
            let uid = v.user_id.ok_or(err(500, "internal"))?;
            let user: Option<UserRow> =
                first(db, &format!("SELECT {USER_COLS} FROM users WHERE id = ?"), &[s(&uid)]).await?;
            let user = user.ok_or(err(500, "internal"))?;
            let token = new_session(db, &uid).await?;
            let needs = user.name.is_none() || user.gender.is_none();
            json_resp(200, json!({ "status": "verified", "token": token, "needsProfile": needs }))
        }
        _ => json_resp(200, json!({ "status": "consumed" })),
    }
}

#[derive(Deserialize)]
struct InboundBody {
    #[serde(rename = "senderWa")]
    sender_wa: String,
    text: String,
}

#[derive(Deserialize)]
struct CodeRow {
    pending_id: String,
    status: String,
    expires_at: String,
}

async fn wa_inbound(req: &mut Request, env: &Env, db: &D1Database) -> Api {
    let secret = env.secret("WA_INTERNAL_SECRET").map(|s| s.to_string()).unwrap_or_default();
    let given = req.headers().get("x-internal-secret").ok().flatten().unwrap_or_default();
    // Compare even when the secret is unset; an empty secret never authenticates.
    if !constant_time_eq(&given, &secret) || secret.is_empty() {
        return Err(err(401, "unauthorized"));
    }
    let b: InboundBody = body(req).await?;

    let respond = |r: InboundResult| json_resp(200, json!({ "result": r.as_str(), "reply": reply_for(r) }));

    let Some(code) = extract_code(&b.text) else {
        return respond(InboundResult::UnknownCode);
    };
    let row: Option<CodeRow> = first(
        db,
        "SELECT pending_id, status, expires_at FROM verifications WHERE code = ?",
        &[s(&code)],
    )
    .await?;
    let Some(row) = row else {
        return respond(InboundResult::UnknownCode);
    };
    if row.status != "pending" {
        return respond(InboundResult::AlreadyUsed);
    }
    if row.expires_at < now_iso() {
        return respond(InboundResult::Expired);
    }
    let phone = normalize_phone(&b.sender_wa).ok_or(err(400, "invalid_phone"))?;

    let existing: Option<UserRow> =
        first(db, &format!("SELECT {USER_COLS} FROM users WHERE phone = ?"), &[s(&phone)]).await?;
    let user_id = match existing {
        Some(u) => u.id,
        None => {
            let id = random_hex(16);
            run(
                db,
                "INSERT OR IGNORE INTO users (id, phone, name, gender, is_demo, created_at) VALUES (?, ?, NULL, NULL, 0, ?)",
                &[s(&id), s(&phone), s(&now_iso())],
            )
            .await?;
            // Re-read in case a concurrent insert won the race.
            let u: Option<UserRow> =
                first(db, &format!("SELECT {USER_COLS} FROM users WHERE phone = ?"), &[s(&phone)]).await?;
            u.ok_or(err(500, "internal"))?.id
        }
    };
    let changed = run(
        db,
        "UPDATE verifications SET status = 'verified', user_id = ? WHERE pending_id = ? AND status = 'pending'",
        &[s(&user_id), s(&row.pending_id)],
    )
    .await?;
    if changed == 0 {
        return respond(InboundResult::AlreadyUsed);
    }
    respond(InboundResult::Verified)
}

// ---------- demo ----------

async fn demo_start(req: &Request, db: &D1Database) -> Api {
    let ip = req.headers().get("CF-Connecting-IP").ok().flatten().unwrap_or_else(|| "local".into());
    let key = format!("demo:{}", &sha256_hex(&ip)[..16]);
    let now = now_iso();
    let window = now[..13].to_string(); // YYYY-MM-DDTHH
    let _ = run(db, "DELETE FROM rate_limits WHERE window < ?", &[s(&window)]).await;
    #[derive(Deserialize)]
    struct Cnt {
        count: i64,
    }
    let c: Option<Cnt> = first(
        db,
        "INSERT INTO rate_limits (key, window, count) VALUES (?, ?, 1) \
         ON CONFLICT(key, window) DO UPDATE SET count = count + 1 RETURNING count",
        &[s(&key), s(&window)],
    )
    .await?;
    if c.map(|c| c.count).unwrap_or(1) > DEMO_LIMIT_PER_HOUR {
        return Err(err(429, "rate_limited"));
    }

    let mut personas = Vec::new();
    for (name, gender) in [("Ahmad", "ikhwan"), ("Aisyah", "akhwat")] {
        let mut digits = [0u8; 9];
        random_bytes(&mut digits);
        let phone = format!("6200{}", digits.iter().map(|d| (d % 10).to_string()).collect::<String>());
        let id = random_hex(16);
        run(
            db,
            "INSERT INTO users (id, phone, name, gender, is_demo, created_at) VALUES (?, ?, ?, ?, 1, ?)",
            &[s(&id), s(&phone), s(name), s(gender), s(&now)],
        )
        .await?;
        let token = new_session(db, &id).await?;
        personas.push(json!({ "token": token, "name": name, "gender": gender, "phone": phone }));
    }
    json_resp(200, json!({ "personas": personas }))
}

// ---------- me ----------

#[derive(Deserialize)]
struct MatchRow {
    id: String,
    other_name: Option<String>,
    other_phone: String,
    created_at: String,
}

impl MatchRow {
    fn to_json(&self) -> Value {
        json!({ "id": self.id, "otherName": self.other_name.clone().unwrap_or_default(),
                "otherPhone": self.other_phone, "createdAt": self.created_at })
    }
}

async fn me_get(db: &D1Database, u: &UserRow) -> Api {
    let niat: Vec<NiatRow> = all(
        db,
        &format!("SELECT {NIAT_COLS} FROM niat WHERE from_user = ? ORDER BY created_at, id"),
        &[s(&u.id)],
    )
    .await?;
    let matches: Vec<MatchRow> = all(
        db,
        "SELECT m.id AS id, o.name AS other_name, o.phone AS other_phone, m.created_at AS created_at \
         FROM matches m JOIN users o ON o.id = CASE WHEN m.user_a = ?1 THEN m.user_b ELSE m.user_a END \
         WHERE m.user_a = ?1 OR m.user_b = ?1 ORDER BY m.created_at, m.id",
        &[s(&u.id)],
    )
    .await?;
    let active = niat.iter().filter(|n| n.status == "active").count();
    json_resp(
        200,
        json!({
            "user": u.to_json(),
            "niat": niat.iter().map(NiatRow::to_json).collect::<Vec<_>>(),
            "matches": matches.iter().map(MatchRow::to_json).collect::<Vec<_>>(),
            "limits": { "maxActive": MAX_ACTIVE, "active": active },
        }),
    )
}

#[derive(Deserialize)]
struct ProfileBody {
    name: String,
    gender: String,
}

async fn me_put(req: &mut Request, db: &D1Database, u: &UserRow) -> Api {
    let b: ProfileBody = body(req).await?;
    let name = validate_name(&b.name).ok_or(err(400, "invalid_name"))?;
    if !is_gender(&b.gender) {
        return Err(err(400, "invalid_gender"));
    }
    run(db, "UPDATE users SET name = ?, gender = ? WHERE id = ?", &[s(&name), s(&b.gender), s(&u.id)]).await?;
    let updated = UserRow {
        id: u.id.clone(),
        phone: u.phone.clone(),
        name: Some(name),
        gender: Some(b.gender),
        is_demo: u.is_demo,
    };
    json_resp(200, json!({ "user": updated.to_json() }))
}

// ---------- niat ----------

#[derive(Deserialize)]
struct NiatBody {
    phone: String,
    label: Option<String>,
}

#[derive(Deserialize)]
struct Counterpart {
    niat_id: String,
    user_id: String,
    name: Option<String>,
    gender: Option<String>,
}

#[derive(Deserialize)]
struct Cnt {
    c: i64,
}

async fn niat_add(req: &mut Request, db: &D1Database, u: &UserRow) -> Api {
    let b: NiatBody = body(req).await?;
    if u.name.is_none() || u.gender.is_none() {
        return Err(err(400, "profile_required"));
    }
    let phone = normalize_phone(&b.phone).ok_or(err(400, "invalid_phone"))?;
    let label = validate_label(b.label.as_deref()).map_err(|_| err(400, "invalid_label"))?;
    if phone == u.phone {
        return Err(err(400, "self"));
    }
    let dup: Option<Value> = first(
        db,
        "SELECT 1 AS ok FROM niat WHERE from_user = ? AND to_phone = ?",
        &[s(&u.id), s(&phone)],
    )
    .await?;
    if dup.is_some() {
        return Err(err(409, "duplicate"));
    }

    let id = random_hex(16);
    let invite = random_hex(16);
    let created = now_iso();
    // Atomic limit check + insert.
    let ins = run(
        db,
        "INSERT INTO niat (id, from_user, to_phone, label, status, invite_token, created_at) \
         SELECT ?1, ?2, ?3, ?4, 'active', ?5, ?6 \
         WHERE (SELECT COUNT(*) FROM niat WHERE from_user = ?2 AND status = 'active') < ?7",
        &[s(&id), s(&u.id), s(&phone), opt(&label), s(&invite), s(&created), JsValue::from_f64(MAX_ACTIVE as f64)],
    )
    .await;
    match ins {
        Ok(0) => return Err(err(400, "limit_reached")),
        Ok(_) => {}
        Err(e) if e.to_string().contains("UNIQUE") => return Err(err(409, "duplicate")),
        Err(e) => return Err(e.into()),
    }

    let mut niat = NiatRow {
        id: id.clone(),
        to_phone: phone.clone(),
        label,
        status: "active".into(),
        invite_token: invite,
        created_at: created,
    };

    // Mutual detection: an active niat from the person at `phone`, pointing to me.
    let other: Option<Counterpart> = first(
        db,
        "SELECT n.id AS niat_id, o.id AS user_id, o.name AS name, o.gender AS gender \
         FROM niat n JOIN users o ON o.id = n.from_user \
         WHERE o.phone = ? AND n.to_phone = ? AND n.status = 'active'",
        &[s(&phone), s(&u.phone)],
    )
    .await?;
    if let Some(o) = other {
        let blocked: Option<Cnt> = first(
            db,
            "SELECT COUNT(*) AS c FROM blocks WHERE (user_id = ?1 AND blocked_phone = ?2) OR (user_id = ?3 AND blocked_phone = ?4)",
            &[s(&u.id), s(&phone), s(&o.user_id), s(&u.phone)],
        )
        .await?;
        let is_blocked = blocked.map(|c| c.c > 0).unwrap_or(false);
        if can_match(u.gender.as_deref(), o.gender.as_deref(), is_blocked) {
            let match_id = random_hex(16);
            let at = now_iso();
            let (ua, ub) = (u.id.as_str(), o.user_id.as_str());
            db.batch(vec![
                db.prepare("INSERT INTO matches (id, user_a, user_b, created_at) VALUES (?, ?, ?, ?)")
                    .bind(&[s(&match_id), s(ua), s(ub), s(&at)])?,
                db.prepare("UPDATE niat SET status = 'matched' WHERE id = ?").bind(&[s(&id)])?,
                db.prepare("UPDATE niat SET status = 'matched' WHERE id = ?").bind(&[s(&o.niat_id)])?,
            ])
            .await?;
            niat.status = "matched".into();
            return json_resp(
                200,
                json!({
                    "niat": niat.to_json(),
                    "matched": true,
                    "match": { "id": match_id, "otherName": o.name.unwrap_or_default(), "otherPhone": phone, "createdAt": at },
                }),
            );
        }
    }
    json_resp(200, json!({ "niat": niat.to_json(), "matched": false }))
}

async fn niat_delete(db: &D1Database, u: &UserRow, id: &str) -> Api {
    #[derive(Deserialize)]
    struct St {
        status: String,
    }
    let row: Option<St> =
        first(db, "SELECT status FROM niat WHERE id = ? AND from_user = ?", &[s(id), s(&u.id)]).await?;
    let Some(row) = row else {
        return Err(err(404, "not_found"));
    };
    if row.status == "matched" {
        return Err(err(409, "matched"));
    }
    run(db, "DELETE FROM niat WHERE id = ? AND from_user = ? AND status = 'active'", &[s(id), s(&u.id)]).await?;
    json_resp(200, json!({ "ok": true }))
}

#[derive(Deserialize)]
struct BlockBody {
    phone: String,
}

async fn block(req: &mut Request, db: &D1Database, u: &UserRow) -> Api {
    let b: BlockBody = body(req).await?;
    let phone = normalize_phone(&b.phone).ok_or(err(400, "invalid_phone"))?;
    run(
        db,
        "INSERT OR IGNORE INTO blocks (user_id, blocked_phone, created_at) VALUES (?, ?, ?)",
        &[s(&u.id), s(&phone), s(&now_iso())],
    )
    .await?;
    json_resp(200, json!({ "ok": true }))
}
