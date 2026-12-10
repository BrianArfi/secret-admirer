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

async fn first<T: for<'de> Deserialize<'de>>(
    db: &D1Database,
    sql: &str,
    args: &[JsValue],
) -> Result<Option<T>> {
    db.prepare(sql).bind(args)?.first::<T>(None).await
}

async fn all<T: for<'de> Deserialize<'de>>(
    db: &D1Database,
    sql: &str,
    args: &[JsValue],
) -> Result<Vec<T>> {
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
    staff_role: Option<String>,
    demo_group: Option<String>,
}

impl UserRow {
    fn to_json(&self) -> Value {
        json!({ "id": self.id, "phone": self.phone, "name": self.name, "gender": self.gender,
                "isDemo": self.is_demo != 0, "staffRole": self.staff_role })
    }
}

#[derive(Deserialize)]
struct NiatRow {
    id: String,
    to_phone: String,
    label: Option<String>,
    #[allow(dead_code)]
    status: String,
    invite_token: String,
    created_at: String,
}

impl NiatRow {
    fn to_json(&self) -> Value {
        json!({ "id": self.id, "toPhone": self.to_phone, "label": self.label,
                "inviteToken": self.invite_token, "createdAt": self.created_at })
    }
}

const USER_COLS: &str = "id, phone, name, gender, is_demo, staff_role, demo_group";
const NIAT_COLS: &str = "id, to_phone, label, status, invite_token, created_at";

pub async fn handle(mut req: Request, env: Env, ctx: Context) -> Response {
    let res = route(&mut req, &env, &ctx).await;
    match res {
        Ok(r) => r,
        Err(e) => Response::from_json(&json!({ "error": e.code }))
            .map(|r| r.with_status(e.status))
            .unwrap_or_else(|_| Response::error("internal", 500).unwrap()),
    }
}

async fn route(req: &mut Request, env: &Env, ctx: &Context) -> Api {
    let url = req.url()?;
    let path = url.path().trim_end_matches('/').to_string();
    let method = req.method();
    let db = env.d1("DB")?;
    let segs: Vec<&str> = path.trim_start_matches('/').split('/').collect();

    match (segs.as_slice(), &method) {
        (["api", "auth", "start"], Method::Post) => auth_start(&db).await,
        (["api", "auth", "status"], Method::Get) => {
            let pid = url
                .query_pairs()
                .find(|(k, _)| k == "pendingId")
                .map(|(_, v)| v.to_string())
                .unwrap_or_default();
            auth_status(&db, &pid).await
        }
        (["api", "auth", "logout"], Method::Post) => {
            let token = bearer(req).ok_or(err(401, "unauthorized"))?;
            let _ = auth(&db, req).await?;
            run(
                &db,
                "DELETE FROM sessions WHERE token_hash = ?",
                &[s(&sha256_hex(&token))],
            )
            .await?;
            json_resp(200, json!({ "ok": true }))
        }
        (["api", "internal", "wa-inbound"], Method::Post) => wa_inbound(req, env, &db).await,
        (["api", "demo", "start"], Method::Post) => demo_start(req, env, &db).await,
        (["api", "me"], Method::Get) => {
            let u = auth(&db, req).await?;
            me_get(&db, &u).await
        }
        (["api", "proof"], Method::Get) => proof_get(&db).await,
        (["api", "me"], Method::Put) => {
            let u = auth(&db, req).await?;
            me_put(req, &db, &u).await
        }
        (["api", "niat"], Method::Post) => {
            let u = auth(&db, req).await?;
            niat_add(req, env, ctx, &db, &u).await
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
                "SELECT 1 AS ok FROM niat WHERE invite_token = ? AND status != 'withdrawn'",
                &[s(token)],
            )
            .await?;
            json_resp(200, json!({ "valid": row.is_some() }))
        }
        (["api", "rooms", id], Method::Get) => {
            let u = auth(&db, req).await?;
            room_get(&db, &u, id).await
        }
        (["api", "rooms", id, "accept"], Method::Post) => {
            let u = auth(&db, req).await?;
            room_accept(&db, &u, id).await
        }
        (["api", "rooms", id, "messages"], Method::Post) => {
            let u = auth(&db, req).await?;
            room_post(req, &db, &u, id).await
        }
        (["api", "staff", "rooms"], Method::Get) => {
            let u = auth(&db, req).await?;
            staff_rooms(&db, &u).await
        }
        (["api", "staff", "rooms", id, "join"], Method::Post) => {
            let u = auth(&db, req).await?;
            staff_join(req, &db, &u, id).await
        }
        (["api", "staff", "rooms", id, "warn"], Method::Post) => {
            let u = auth(&db, req).await?;
            staff_warn(req, &db, &u, id).await
        }
        (["api", "staff", "rooms", id, "close"], Method::Post) => {
            let u = auth(&db, req).await?;
            staff_close(req, &db, &u, id).await
        }
        (["api", "staff", "messages", id, "hide"], Method::Post) => {
            let u = auth(&db, req).await?;
            staff_hide(&db, &u, id).await
        }
        (
            ["api", "auth", "start"]
            | ["api", "auth", "status"]
            | ["api", "auth", "logout"]
            | ["api", "internal", "wa-inbound"]
            | ["api", "demo", "start"]
            | ["api", "me"]
            | ["api", "proof"]
            | ["api", "niat"]
            | ["api", "niat", _]
            | ["api", "block"]
            | ["api", "invite", _]
            | ["api", "rooms", _]
            | ["api", "rooms", _, "accept"]
            | ["api", "rooms", _, "messages"]
            | ["api", "staff", "rooms"]
            | ["api", "staff", "rooms", _, "join" | "warn" | "close"]
            | ["api", "staff", "messages", _, "hide"],
            _,
        ) => Err(err(405, "method_not_allowed")),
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
        "SELECT u.id, u.phone, u.name, u.gender, u.is_demo, u.staff_role, u.demo_group FROM sessions s JOIN users u ON u.id = s.user_id \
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
        &[
            s(&sha256_hex(&token)),
            s(user_id),
            s(&now_iso()),
            s(&iso_in_days(SESSION_TTL_DAYS)),
        ],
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
            let user: Option<UserRow> = first(
                db,
                &format!("SELECT {USER_COLS} FROM users WHERE id = ?"),
                &[s(&uid)],
            )
            .await?;
            let user = user.ok_or(err(500, "internal"))?;
            let token = new_session(db, &uid).await?;
            let needs = user.name.is_none() || user.gender.is_none();
            json_resp(
                200,
                json!({ "status": "verified", "token": token, "needsProfile": needs }),
            )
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
    let secret = env
        .secret("WA_INTERNAL_SECRET")
        .map(|s| s.to_string())
        .unwrap_or_default();
    let given = req
        .headers()
        .get("x-internal-secret")
        .ok()
        .flatten()
        .unwrap_or_default();
    // Compare even when the secret is unset; an empty secret never authenticates.
    if !constant_time_eq(&given, &secret) || secret.is_empty() {
        return Err(err(401, "unauthorized"));
    }
    let b: InboundBody = body(req).await?;

    let respond =
        |r: InboundResult| json_resp(200, json!({ "result": r.as_str(), "reply": reply_for(r) }));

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

    let existing: Option<UserRow> = first(
        db,
        &format!("SELECT {USER_COLS} FROM users WHERE phone = ?"),
        &[s(&phone)],
    )
    .await?;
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
            let u: Option<UserRow> = first(
                db,
                &format!("SELECT {USER_COLS} FROM users WHERE phone = ?"),
                &[s(&phone)],
            )
            .await?;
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

/// The visitor's IP. Requests through the secretadmirer.brianarfi.com edge Worker reach this Worker
/// from a Cloudflare address, so the edge passes the visitor's IP along with a shared secret, and
/// that header is trusted only when the secret matches.
fn client_ip(req: &Request, env: &Env) -> String {
    let h = req.headers();
    let expected = env
        .secret("EDGE_SECRET")
        .map(|v| v.to_string())
        .unwrap_or_default();
    if !expected.is_empty() {
        let given = h.get("X-SA-Edge").ok().flatten().unwrap_or_default();
        if same_secret(&given, &expected) {
            if let Some(ip) = h
                .get("X-SA-Client-IP")
                .ok()
                .flatten()
                .filter(|v| !v.is_empty())
            {
                return ip;
            }
        }
    }
    h.get("CF-Connecting-IP")
        .ok()
        .flatten()
        .unwrap_or_else(|| "local".into())
}

async fn demo_start(req: &Request, env: &Env, db: &D1Database) -> Api {
    let ip = client_ip(req, env);
    let key = format!("demo:{}", &sha256_hex(&ip)[..16]);
    let now = now_iso();
    let window = now[..13].to_string(); // YYYY-MM-DDTHH
    let _ = run(
        db,
        "DELETE FROM rate_limits WHERE window < ?",
        &[s(&window)],
    )
    .await;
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

    let group = random_hex(8);
    let mut personas = Vec::new();
    for (name, gender, staff) in [
        ("Ahmad", Some("ikhwan"), None),
        ("Aisyah", Some("akhwat"), None),
        ("Moderator Demo", None, Some("moderator")),
    ] {
        let mut digits = [0u8; 9];
        random_bytes(&mut digits);
        let phone = format!(
            "6200{}",
            digits
                .iter()
                .map(|d| (d % 10).to_string())
                .collect::<String>()
        );
        let id = random_hex(16);
        run(
            db,
            "INSERT INTO users (id, phone, name, gender, is_demo, created_at, staff_role, demo_group) \
             VALUES (?, ?, ?, ?, 1, ?, ?, ?)",
            &[s(&id), s(&phone), s(name), gender.map(s).unwrap_or(JsValue::NULL),
              s(&now), staff.map(s).unwrap_or(JsValue::NULL), s(&group)],
        )
        .await?;
        let token = new_session(db, &id).await?;
        personas.push(json!({ "token": token, "name": name, "gender": gender, "phone": phone, "staffRole": staff }));
    }
    json_resp(200, json!({ "personas": personas }))
}

// ---------- me ----------

#[derive(Deserialize)]
struct MeRoomRow {
    id: String,
    status: String,
    my_role: String,
    accepted_rules_at: Option<String>,
    last_message_at: Option<String>,
}

const ALERT_TEXT: &str = "Ruang taaruf baru menunggu moderator di Secret Admirer. Buka: https://secret-admirer.brianarfi.workers.dev/#/staff";

/// Fire-and-forget Telegram alert. Never logs the token, chat id or URL.
/// Values are trimmed: a secret piped in from a shell often carries a trailing newline,
/// which would break the Telegram URL.
async fn notify_moderators(env: &Env) {
    let token = env
        .secret("TG_BOT_TOKEN")
        .map(|v| v.to_string().trim().to_string())
        .ok()
        .filter(|v| !v.is_empty());
    let chat = env
        .secret("TG_CHAT_ID")
        .map(|v| v.to_string())
        .or_else(|_| env.var("TG_CHAT_ID").map(|v| v.to_string()))
        .map(|v| v.trim().to_string())
        .ok()
        .filter(|v| !v.is_empty());
    let (Some(token), Some(chat)) = (token, chat) else {
        console_log!("moderator alert skipped: telegram not configured");
        return;
    };
    let payload = json!({ "chat_id": chat, "text": ALERT_TEXT, "disable_web_page_preview": true });
    let sent = async {
        let h = Headers::new();
        h.set("Content-Type", "application/json")?;
        let mut init = RequestInit::new();
        init.with_method(Method::Post)
            .with_headers(h)
            .with_body(Some(s(&payload.to_string())));
        let r = Request::new_with_init(
            &format!("https://api.telegram.org/bot{token}/sendMessage"),
            &init,
        )?;
        Fetch::Request(r).send().await
    }
    .await;
    match sent {
        Ok(r) if r.status_code() < 300 => {}
        Ok(r) => console_log!("moderator alert failed: status {}", r.status_code()),
        Err(_) => console_log!("moderator alert failed: request error"),
    }
}

const TLN_STATS_URL: &str = "https://api.taaruflalunikah.id/rest/v1/rpc/get_landing_stats_v2";
const TLN_PUBLISHABLE_KEY: &str = "sb_publishable_i0AQnIOKhFZ-luPUJ8-o1Q__ueY1fId";
const TLN_CACHE_KEY: &str = "https://cache.internal/tln-proof";

async fn tln_fetch_live() -> Option<TlnProof> {
    let h = Headers::new();
    h.set("apikey", TLN_PUBLISHABLE_KEY).ok()?;
    h.set("Authorization", &format!("Bearer {TLN_PUBLISHABLE_KEY}"))
        .ok()?;
    h.set("Content-Type", "application/json").ok()?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post)
        .with_headers(h)
        .with_body(Some(s("{}")));
    let r = Request::new_with_init(TLN_STATS_URL, &init).ok()?;
    let call = async {
        let mut resp = Fetch::Request(r).send().await.ok()?;
        if resp.status_code() != 200 {
            return None;
        }
        let v: Value = resp.json().await.ok()?;
        tln_proof_from_json(&v)
    };
    let timeout = Delay::from(std::time::Duration::from_secs(3));
    futures_util::pin_mut!(call);
    futures_util::pin_mut!(timeout);
    match futures_util::future::select(call, timeout).await {
        futures_util::future::Either::Left((res, _)) => res,
        futures_util::future::Either::Right(_) => None,
    }
}

/// Returns the proof numbers plus whether they are live (cached or fresh) rather than the snapshot.
async fn tln_proof() -> (TlnProof, bool) {
    let cache = Cache::default();
    if let Ok(Some(mut hit)) = cache.get(TLN_CACHE_KEY, false).await {
        if let Ok(v) = hit.json::<Value>().await {
            if let Some(p) = tln_proof_from_json(&v) {
                return (p, true);
            }
        }
    }
    match tln_fetch_live().await {
        Some(p) => {
            let body = json!({ "successfulRooms": p.couples, "totalRooms": p.sessions,
                               "totalUsers": p.members, "activeFacilitators": p.facilitators });
            if let Ok(mut resp) = Response::from_json(&body) {
                let _ = resp.headers_mut().set("Cache-Control", "max-age=3600");
                let _ = cache.put(TLN_CACHE_KEY, resp).await;
            }
            (p, true)
        }
        None => (TLN_SNAPSHOT, false),
    }
}

async fn proof_get(db: &D1Database) -> Api {
    let (tln, live) = tln_proof().await;
    let saves: Option<Cnt> = first(
        db,
        "SELECT COUNT(*) AS c FROM niat n JOIN users f ON f.id = n.from_user \
         WHERE n.status IN ('active','matched') AND f.is_demo = 0",
        &[],
    )
    .await?;
    let members: Option<Cnt> = first(
        db,
        "SELECT COUNT(*) AS c FROM users WHERE is_demo = 0 AND name IS NOT NULL",
        &[],
    )
    .await?;
    let rooms: Option<Cnt> =
        first(db, "SELECT COUNT(*) AS c FROM rooms WHERE is_demo = 0", &[]).await?;
    let n = |c: Option<Cnt>| c.map(|c| c.c).unwrap_or(0);
    let mut resp = json_resp(
        200,
        json!({
            "tln": { "couples": tln.couples, "sessions": tln.sessions, "members": tln.members,
                     "facilitators": tln.facilitators, "live": live },
            "sa": { "saves": n(saves), "members": n(members), "rooms": n(rooms) },
        }),
    )?;
    resp.headers_mut()
        .set("Cache-Control", "public, max-age=300")
        .map_err(worker::Error::from)?;
    Ok(resp)
}

async fn me_get(db: &D1Database, u: &UserRow) -> Api {
    let saved: Option<Cnt> = first(
        db,
        "SELECT COUNT(*) AS c FROM niat n JOIN users f ON f.id = n.from_user \
         WHERE n.to_phone = ?1 AND n.status IN ('active','matched') AND f.id != ?2 \
         AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.user_id = ?2 AND b.blocked_phone = f.phone) \
         AND ((?3 = 0 AND f.is_demo = 0) OR (?3 != 0 AND f.is_demo != 0 AND f.demo_group IS ?4))",
        &[s(&u.phone), s(&u.id), JsValue::from_f64(u.is_demo as f64), opt(&u.demo_group)],
    )
    .await?;
    let saved_by = saved.map(|c| c.c).unwrap_or(0);
    let niat: Vec<NiatRow> = all(
        db,
        &format!("SELECT {NIAT_COLS} FROM niat WHERE from_user = ? AND status != 'withdrawn' ORDER BY created_at, id"),
        &[s(&u.id)],
    )
    .await?;
    // Rooms only appear once a staff member has joined (status open or closed).
    let rooms: Vec<MeRoomRow> = all(
        db,
        "SELECT r.id AS id, r.status AS status, rm.role AS my_role, rm.accepted_rules_at AS accepted_rules_at, \
         (SELECT MAX(created_at) FROM messages WHERE room_id = r.id) AS last_message_at \
         FROM room_members rm JOIN rooms r ON r.id = rm.room_id \
         WHERE rm.user_id = ? AND r.status IN ('open','closed') \
         AND EXISTS (SELECT 1 FROM room_members st WHERE st.room_id = r.id AND st.role IN ('moderator','pembimbing')) \
         ORDER BY r.created_at, r.id",
        &[s(&u.id)],
    )
    .await?;
    let rooms_json: Vec<Value> = rooms
        .iter()
        .map(|r| {
            let staff = is_staff_role(&r.my_role);
            json!({ "id": r.id, "status": r.status, "myRole": r.my_role,
                    "rulesAccepted": staff || r.accepted_rules_at.is_some(), "lastMessageAt": r.last_message_at })
        })
        .collect();
    json_resp(
        200,
        json!({
            "user": u.to_json(),
            "niat": niat.iter().map(NiatRow::to_json).collect::<Vec<_>>(),
            "rooms": rooms_json,
            "limits": { "maxActive": MAX_ACTIVE, "active": niat.len() },
            "savedBy": saved_by,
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
    run(
        db,
        "UPDATE users SET name = ?, gender = ? WHERE id = ?",
        &[s(&name), s(&b.gender), s(&u.id)],
    )
    .await?;
    let updated = UserRow {
        id: u.id.clone(),
        phone: u.phone.clone(),
        name: Some(name),
        gender: Some(b.gender),
        is_demo: u.is_demo,
        staff_role: u.staff_role.clone(),
        demo_group: u.demo_group.clone(),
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
    gender: Option<String>,
    is_demo: i64,
    demo_group: Option<String>,
}

#[derive(Deserialize)]
struct Cnt {
    c: i64,
}

async fn niat_add(
    req: &mut Request,
    env: &Env,
    ctx: &Context,
    db: &D1Database,
    u: &UserRow,
) -> Api {
    let res = niat_add_inner(req, env, ctx, db, u).await;
    // Timing mask: every success path takes a random 150 to 450 ms so latency never hints at a match.
    if res.is_ok() {
        let mut b = [0u8; 4];
        random_bytes(&mut b);
        Delay::from(std::time::Duration::from_millis(mask_delay_ms(b) as u64)).await;
    }
    res
}

async fn niat_add_inner(
    req: &mut Request,
    env: &Env,
    ctx: &Context,
    db: &D1Database,
    u: &UserRow,
) -> Api {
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
        "SELECT 1 AS ok FROM niat WHERE from_user = ? AND to_phone = ? AND status != 'withdrawn'",
        &[s(&u.id), s(&phone)],
    )
    .await?;
    if dup.is_some() {
        return Err(err(409, "duplicate"));
    }
    // A withdrawn row would collide with UNIQUE(from_user, to_phone); drop it so the number can be re-added.
    run(
        db,
        "DELETE FROM niat WHERE from_user = ? AND to_phone = ? AND status = 'withdrawn'",
        &[s(&u.id), s(&phone)],
    )
    .await?;

    let id = random_hex(16);
    let invite = random_hex(16);
    let created = now_iso();
    // Atomic limit check + insert.
    let ins = run(
        db,
        "INSERT INTO niat (id, from_user, to_phone, label, status, invite_token, created_at) \
         SELECT ?1, ?2, ?3, ?4, 'active', ?5, ?6 \
         WHERE (SELECT COUNT(*) FROM niat WHERE from_user = ?2 AND status != 'withdrawn') < ?7",
        &[
            s(&id),
            s(&u.id),
            s(&phone),
            opt(&label),
            s(&invite),
            s(&created),
            JsValue::from_f64(MAX_ACTIVE as f64),
        ],
    )
    .await;
    match ins {
        Ok(0) => return Err(err(400, "limit_reached")),
        Ok(_) => {}
        Err(e) if e.to_string().contains("UNIQUE") => return Err(err(409, "duplicate")),
        Err(e) => return Err(e.into()),
    }

    let niat = NiatRow {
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
        "SELECT n.id AS niat_id, o.id AS user_id, o.gender AS gender, o.is_demo AS is_demo, o.demo_group AS demo_group \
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
            let room_id = random_hex(16);
            let at = now_iso();
            let (ua, ub) = (u.id.as_str(), o.user_id.as_str());
            let room_demo = (u.is_demo != 0 || o.is_demo != 0) as i64 as f64;
            let group = if u.demo_group.is_some() {
                u.demo_group.clone()
            } else {
                o.demo_group.clone()
            };
            let my_role = u.gender.clone().unwrap_or_default();
            let other_role = o.gender.clone().unwrap_or_default();
            db.batch(vec![
                db.prepare("INSERT INTO matches (id, user_a, user_b, created_at) VALUES (?, ?, ?, ?)")
                    .bind(&[s(&match_id), s(ua), s(ub), s(&at)])?,
                db.prepare("UPDATE niat SET status = 'matched' WHERE id = ?").bind(&[s(&id)])?,
                db.prepare("UPDATE niat SET status = 'matched' WHERE id = ?").bind(&[s(&o.niat_id)])?,
                db.prepare("INSERT INTO rooms (id, match_id, status, is_demo, demo_group, created_at) VALUES (?, ?, 'waiting', ?, ?, ?)")
                    .bind(&[s(&room_id), s(&match_id), JsValue::from_f64(room_demo), opt(&group), s(&at)])?,
                db.prepare("INSERT INTO room_members (room_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)")
                    .bind(&[s(&room_id), s(ua), s(&my_role), s(&at)])?,
                db.prepare("INSERT INTO room_members (room_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)")
                    .bind(&[s(&room_id), s(ub), s(&other_role), s(&at)])?,
            ])
            .await?;
            // No-leak: the response is identical whether or not a match happened.
            if room_demo == 0.0 {
                let env = env.clone();
                ctx.wait_until(async move { notify_moderators(&env).await });
            }
        }
    }
    json_resp(200, json!({ "niat": niat.to_json() }))
}

async fn niat_delete(db: &D1Database, u: &UserRow, id: &str) -> Api {
    #[derive(Deserialize)]
    struct St {
        status: String,
    }
    let row: Option<St> = first(
        db,
        "SELECT status FROM niat WHERE id = ? AND from_user = ?",
        &[s(id), s(&u.id)],
    )
    .await?;
    let Some(row) = row else {
        return Err(err(404, "not_found"));
    };
    // Same answer for active and matched; matched rows are kept as 'withdrawn' (the room is unaffected).
    match row.status.as_str() {
        "active" => {
            run(
                db,
                "DELETE FROM niat WHERE id = ? AND from_user = ? AND status = 'active'",
                &[s(id), s(&u.id)],
            )
            .await?;
        }
        "matched" => {
            run(db, "UPDATE niat SET status = 'withdrawn' WHERE id = ? AND from_user = ? AND status = 'matched'", &[s(id), s(&u.id)]).await?;
        }
        _ => {}
    }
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

// ---------- rooms ----------

#[derive(Deserialize)]
struct RoomRow {
    id: String,
    status: String,
    is_demo: i64,
    demo_group: Option<String>,
    closed_reason: Option<String>,
}

struct Access {
    room: RoomRow,
    /// Role of the caller inside the room (ikhwan/akhwat/moderator/pembimbing).
    role: String,
    staff: bool,
    rules_accepted: bool,
    /// True when staff of this caller has joined (staff only; members always true).
    joined: bool,
}

fn require_staff(u: &UserRow) -> std::result::Result<&str, ApiError> {
    u.staff_role.as_deref().ok_or(err(403, "forbidden"))
}

async fn load_room(db: &D1Database, id: &str) -> std::result::Result<RoomRow, ApiError> {
    let r: Option<RoomRow> = first(
        db,
        "SELECT id, status, is_demo, demo_group, closed_reason FROM rooms WHERE id = ?",
        &[s(id)],
    )
    .await?;
    r.ok_or(err(404, "not_found"))
}

#[derive(Deserialize)]
struct MemberRow {
    role: String,
    accepted_rules_at: Option<String>,
}

/// Resolve what the caller may do in a room; 404 when they are not a participant.
async fn room_access(
    db: &D1Database,
    u: &UserRow,
    id: &str,
) -> std::result::Result<Access, ApiError> {
    let room = load_room(db, id).await?;
    let mine: Option<MemberRow> = first(
        db,
        "SELECT role, accepted_rules_at FROM room_members WHERE room_id = ? AND user_id = ?",
        &[s(id), s(&u.id)],
    )
    .await?;
    if let Some(sr) = &u.staff_role {
        if !staff_can_see_room(
            u.demo_group.as_deref(),
            room.is_demo != 0,
            room.demo_group.as_deref(),
        ) {
            return Err(err(404, "not_found"));
        }
        let joined = mine.is_some();
        let role = mine.map(|m| m.role).unwrap_or_else(|| sr.clone());
        return Ok(Access {
            room,
            role,
            staff: true,
            rules_accepted: true,
            joined,
        });
    }
    let m = mine.ok_or(err(404, "not_found"))?;
    if is_staff_role(&m.role) {
        return Err(err(404, "not_found"));
    }
    let staff_joined: Option<Value> = first(
        db,
        "SELECT 1 AS ok FROM room_members WHERE room_id = ? AND role IN ('moderator','pembimbing')",
        &[s(id)],
    )
    .await?;
    if !room_visible_to_member(staff_joined.is_some()) {
        return Err(err(404, "not_found"));
    }
    Ok(Access {
        room,
        role: m.role,
        staff: false,
        rules_accepted: m.accepted_rules_at.is_some(),
        joined: true,
    })
}

#[derive(Deserialize)]
struct PartRow {
    role: String,
    name: Option<String>,
    phone: String,
}

#[derive(Deserialize)]
struct MsgRow {
    id: String,
    user_id: String,
    role: String,
    kind: String,
    body: String,
    hidden: i64,
    created_at: String,
    name: Option<String>,
}

fn msg_label(kind: &str, role: &str, name: Option<&str>) -> String {
    if kind == "system" {
        "Sistem".to_string()
    } else if is_staff_role(role) {
        staff_label(role, name)
    } else {
        member_label(role).to_string()
    }
}

fn msg_json(m: &MsgRow, me: &str, reveal_hidden: bool) -> Value {
    let hide_body = m.hidden != 0 && !reveal_hidden;
    json!({
        "id": m.id, "role": m.role, "label": msg_label(&m.kind, &m.role, m.name.as_deref()),
        "kind": m.kind, "body": if hide_body { "" } else { m.body.as_str() },
        "hidden": m.hidden != 0, "mine": m.user_id == me, "createdAt": m.created_at,
    })
}

async fn room_get(db: &D1Database, u: &UserRow, id: &str) -> Api {
    let a = room_access(db, u, id).await?;
    let parts: Vec<PartRow> = all(
        db,
        "SELECT rm.role AS role, o.name AS name, o.phone AS phone FROM room_members rm JOIN users o ON o.id = rm.user_id \
         WHERE rm.room_id = ? ORDER BY rm.joined_at, rm.user_id",
        &[s(id)],
    )
    .await?;
    let participants: Vec<Value> = parts
        .iter()
        .map(|p| {
            let staff_p = is_staff_role(&p.role);
            let label = if staff_p {
                staff_label(&p.role, p.name.as_deref())
            } else {
                member_label(&p.role).to_string()
            };
            if a.staff {
                json!({ "role": p.role, "label": label, "name": p.name, "phone": p.phone })
            } else {
                json!({ "role": p.role, "label": label })
            }
        })
        .collect();
    let msgs: Vec<MsgRow> = all(
        db,
        "SELECT * FROM (SELECT m.id AS id, m.user_id AS user_id, m.role AS role, m.kind AS kind, m.body AS body, \
         m.hidden AS hidden, m.created_at AS created_at, o.name AS name FROM messages m \
         LEFT JOIN users o ON o.id = m.user_id WHERE m.room_id = ? ORDER BY m.created_at DESC, m.id DESC LIMIT 300) \
         ORDER BY created_at, id",
        &[s(id)],
    )
    .await?;
    json_resp(
        200,
        json!({
            "room": { "id": a.room.id, "status": a.room.status, "closedReason": a.room.closed_reason },
            "me": { "role": a.role, "rulesAccepted": a.rules_accepted },
            "participants": participants,
            "messages": msgs.iter().map(|m| msg_json(m, &u.id, a.staff)).collect::<Vec<_>>(),
        }),
    )
}

async fn room_accept(db: &D1Database, u: &UserRow, id: &str) -> Api {
    let a = room_access(db, u, id).await?;
    if !a.staff {
        run(
            db,
            "UPDATE room_members SET accepted_rules_at = ? WHERE room_id = ? AND user_id = ? AND accepted_rules_at IS NULL",
            &[s(&now_iso()), s(id), s(&u.id)],
        )
        .await?;
    }
    json_resp(200, json!({ "ok": true }))
}

#[derive(Deserialize)]
struct BodyOnly {
    body: String,
}

/// Insert a message and return it in API shape.
async fn insert_message(
    db: &D1Database,
    u: &UserRow,
    room_id: &str,
    role: &str,
    kind: &str,
    body: &str,
) -> Api {
    let id = random_hex(16);
    let at = now_iso();
    run(
        db,
        "INSERT INTO messages (id, room_id, user_id, role, kind, body, hidden, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
        &[s(&id), s(room_id), s(&u.id), s(role), s(kind), s(body), s(&at)],
    )
    .await?;
    let m = MsgRow {
        id,
        user_id: u.id.clone(),
        role: role.to_string(),
        kind: kind.to_string(),
        body: body.to_string(),
        hidden: 0,
        created_at: at,
        name: u.name.clone(),
    };
    json_resp(200, msg_json(&m, &u.id, true))
}

async fn room_post(req: &mut Request, db: &D1Database, u: &UserRow, id: &str) -> Api {
    let a = room_access(db, u, id).await?;
    let b: BodyOnly = body(req).await?;
    let text = validate_message_body(&b.body).ok_or(err(400, "invalid_body"))?;
    if a.staff && !a.joined {
        return Err(err(403, "forbidden"));
    }
    match post_check(a.staff, &a.room.status, a.rules_accepted) {
        Ok(()) => {}
        Err("rules_required") => return Err(err(400, "rules_required")),
        Err(c) => return Err(err(409, c)),
    }
    insert_message(db, u, id, &a.role, "chat", &text).await
}

// ---------- staff ----------

#[derive(Deserialize)]
struct StaffRoomRow {
    id: String,
    status: String,
    created_at: String,
    opened_at: Option<String>,
    message_count: i64,
    last_message_at: Option<String>,
}

#[derive(Deserialize)]
struct StaffMemberRow {
    room_id: String,
    role: String,
    name: Option<String>,
    phone: String,
}

async fn staff_rooms(db: &D1Database, u: &UserRow) -> Api {
    require_staff(u)?;
    let (filter, args): (&str, Vec<JsValue>) = match &u.demo_group {
        Some(g) => ("r.is_demo = 1 AND r.demo_group = ?", vec![s(g)]),
        None => ("r.is_demo = 0", vec![]),
    };
    let rooms: Vec<StaffRoomRow> = all(
        db,
        &format!(
            "SELECT r.id AS id, r.status AS status, r.created_at AS created_at, r.opened_at AS opened_at, \
             (SELECT COUNT(*) FROM messages WHERE room_id = r.id) AS message_count, \
             (SELECT MAX(created_at) FROM messages WHERE room_id = r.id) AS last_message_at \
             FROM rooms r WHERE {filter}"
        ),
        &args,
    )
    .await?;
    let members: Vec<StaffMemberRow> = all(
        db,
        &format!(
            "SELECT rm.room_id AS room_id, rm.role AS role, o.name AS name, o.phone AS phone \
             FROM room_members rm JOIN rooms r ON r.id = rm.room_id JOIN users o ON o.id = rm.user_id \
             WHERE {filter} ORDER BY rm.joined_at, rm.user_id"
        ),
        &args,
    )
    .await?;
    let mut rooms = rooms;
    // Waiting first, then by last activity (newest first).
    rooms.sort_by(|a, b| {
        let wa = a.status != "waiting";
        let wb = b.status != "waiting";
        wa.cmp(&wb).then_with(|| {
            let ka = a
                .last_message_at
                .clone()
                .unwrap_or_else(|| a.created_at.clone());
            let kb = b
                .last_message_at
                .clone()
                .unwrap_or_else(|| b.created_at.clone());
            kb.cmp(&ka)
        })
    });
    let out: Vec<Value> = rooms
        .iter()
        .map(|r| {
            let mine = members.iter().filter(|m| m.room_id == r.id);
            let ms: Vec<Value> = mine
                .clone()
                .filter(|m| !is_staff_role(&m.role))
                .map(|m| json!({ "role": m.role, "name": m.name, "phone": m.phone }))
                .collect();
            let st: Vec<Value> = mine
                .filter(|m| is_staff_role(&m.role))
                .map(|m| json!({ "role": m.role, "name": m.name }))
                .collect();
            json!({ "id": r.id, "status": r.status, "createdAt": r.created_at, "openedAt": r.opened_at,
                    "members": ms, "staff": st, "messageCount": r.message_count, "lastMessageAt": r.last_message_at })
        })
        .collect();
    json_resp(200, json!({ "rooms": out }))
}

#[derive(Deserialize)]
struct JoinBody {
    role: Option<String>,
}

async fn staff_join(req: &mut Request, db: &D1Database, u: &UserRow, id: &str) -> Api {
    let own = require_staff(u)?.to_string();
    // Body is optional.
    let b: Option<JoinBody> = req.json::<JoinBody>().await.ok();
    let role = b.and_then(|b| b.role).unwrap_or(own);
    if !is_staff_role(&role) {
        return Err(err(400, "invalid_role"));
    }
    let a = room_access(db, u, id).await?;
    let now = now_iso();
    run(
        db,
        "INSERT OR IGNORE INTO room_members (room_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)",
        &[s(id), s(&u.id), s(&role), s(&now)],
    )
    .await?;
    let opened = run(
        db,
        "UPDATE rooms SET status = 'open', opened_at = ? WHERE id = ? AND status = 'waiting'",
        &[s(&now), s(id)],
    )
    .await?;
    let mut status = a.room.status.clone();
    if opened > 0 {
        status = "open".into();
        let sys = random_hex(16);
        run(
            db,
            "INSERT INTO messages (id, room_id, user_id, role, kind, body, hidden, created_at) VALUES (?, ?, ?, ?, 'system', ?, 0, ?)",
            &[s(&sys), s(id), s(&u.id), s(&role), s("Ruang dibuka. Moderator sudah hadir."), s(&now)],
        )
        .await?;
    }
    json_resp(
        200,
        json!({ "ok": true, "room": { "id": id, "status": status } }),
    )
}

async fn staff_warn(req: &mut Request, db: &D1Database, u: &UserRow, id: &str) -> Api {
    require_staff(u)?;
    let a = room_access(db, u, id).await?;
    let b: BodyOnly = body(req).await?;
    let text = validate_message_body(&b.body).ok_or(err(400, "invalid_body"))?;
    if !a.joined {
        return Err(err(403, "forbidden"));
    }
    if a.room.status == "closed" {
        return Err(err(409, "room_not_open"));
    }
    insert_message(db, u, id, &a.role, "warning", &text).await
}

#[derive(Deserialize)]
struct CloseBody {
    reason: Option<String>,
}

async fn staff_close(req: &mut Request, db: &D1Database, u: &UserRow, id: &str) -> Api {
    let own = require_staff(u)?.to_string();
    let a = room_access(db, u, id).await?;
    let b: Option<CloseBody> = req.json::<CloseBody>().await.ok();
    let reason = validate_reason(b.as_ref().and_then(|b| b.reason.as_deref()))
        .map_err(|_| err(400, "invalid_reason"))?;
    if a.room.status != "closed" {
        let now = now_iso();
        run(
            db,
            "UPDATE rooms SET status = 'closed', closed_at = ?, closed_reason = ? WHERE id = ? AND status != 'closed'",
            &[s(&now), opt(&reason), s(id)],
        )
        .await?;
        let text = match &reason {
            Some(r) => format!("Ruang ditutup: {r}"),
            None => "Ruang ditutup.".to_string(),
        };
        let role = if a.joined { a.role } else { own };
        let sys = random_hex(16);
        run(
            db,
            "INSERT INTO messages (id, room_id, user_id, role, kind, body, hidden, created_at) VALUES (?, ?, ?, ?, 'system', ?, 0, ?)",
            &[s(&sys), s(id), s(&u.id), s(&role), s(&text), s(&now)],
        )
        .await?;
    }
    json_resp(200, json!({ "ok": true }))
}

async fn staff_hide(db: &D1Database, u: &UserRow, msg_id: &str) -> Api {
    require_staff(u)?;
    #[derive(Deserialize)]
    struct R {
        room_id: String,
    }
    let m: Option<R> = first(
        db,
        "SELECT room_id FROM messages WHERE id = ?",
        &[s(msg_id)],
    )
    .await?;
    let m = m.ok_or(err(404, "not_found"))?;
    room_access(db, u, &m.room_id).await?;
    run(
        db,
        "UPDATE messages SET hidden = 1 WHERE id = ?",
        &[s(msg_id)],
    )
    .await?;
    json_resp(200, json!({ "ok": true }))
}
