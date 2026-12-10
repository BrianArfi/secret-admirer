//! Pure logic: no wasm or worker types here, so it compiles and tests on the host.

use sha2::{Digest, Sha256};

pub const CODE_ALPHABET: &[u8; 32] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
pub const MAX_ACTIVE: i64 = 3;
pub const NAME_MAX: usize = 40;
pub const LABEL_MAX: usize = 40;

/// Normalize a phone number or WhatsApp JID to digits (country code first).
/// Returns None when the result is not 8 to 15 digits.
pub fn normalize_phone(raw: &str) -> Option<String> {
    let mut s = raw.trim();
    if let Some(i) = s.find('@') {
        s = &s[..i];
    }
    if let Some(i) = s.find(':') {
        s = &s[..i];
    }
    let mut d: String = s.chars().filter(|c| c.is_ascii_digit()).collect();
    if let Some(rest) = d.strip_prefix("00") {
        d = rest.to_string();
    }
    let d = if let Some(rest) = d.strip_prefix('0') {
        format!("62{rest}")
    } else if d.starts_with('8') {
        format!("62{d}")
    } else {
        d
    };
    if (8..=15).contains(&d.len()) {
        Some(d)
    } else {
        None
    }
}

/// Build a verification code `SA-XXXXXX` from 6 random bytes.
pub fn code_from_bytes(bytes: &[u8; 6]) -> String {
    let mut out = String::from("SA-");
    for b in bytes {
        out.push(CODE_ALPHABET[(*b & 31) as usize] as char);
    }
    out
}

/// Find a `SA-XXXXXX` code inside free text (case-insensitive).
pub fn extract_code(text: &str) -> Option<String> {
    let up: Vec<char> = text.to_uppercase().chars().collect();
    if up.len() < 9 {
        return None;
    }
    for i in 0..=(up.len() - 9) {
        if up[i] == 'S' && up[i + 1] == 'A' && up[i + 2] == '-' {
            let tail = &up[i + 3..i + 9];
            if tail
                .iter()
                .all(|c| c.is_ascii() && CODE_ALPHABET.contains(&(*c as u8)))
            {
                return Some(up[i..i + 9].iter().collect());
            }
        }
    }
    None
}

/// Mutual-match gate: both genders set and different, and no block either way.
pub fn can_match(a: Option<&str>, b: Option<&str>, blocked: bool) -> bool {
    if blocked {
        return false;
    }
    match (a, b) {
        (Some(x), Some(y)) => is_gender(x) && is_gender(y) && x != y,
        _ => false,
    }
}

pub fn is_gender(g: &str) -> bool {
    g == "ikhwan" || g == "akhwat"
}

pub fn validate_name(raw: &str) -> Option<String> {
    let t = raw.trim();
    let n = t.chars().count();
    if n >= 1 && n <= NAME_MAX {
        Some(t.to_string())
    } else {
        None
    }
}

/// Ok(None) for missing/blank label, Err for too long.
pub fn validate_label(raw: Option<&str>) -> Result<Option<String>, ()> {
    match raw.map(str::trim) {
        None | Some("") => Ok(None),
        Some(t) if t.chars().count() <= LABEL_MAX => Ok(Some(t.to_string())),
        Some(_) => Err(()),
    }
}

pub fn hex(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        s.push_str(&format!("{b:02x}"));
    }
    s
}

pub fn sha256_hex(input: &str) -> String {
    hex(&Sha256::digest(input.as_bytes()))
}

/// Constant-time string compare (hashes both sides so length does not leak).
pub fn constant_time_eq(a: &str, b: &str) -> bool {
    let ha = Sha256::digest(a.as_bytes());
    let hb = Sha256::digest(b.as_bytes());
    let mut diff = 0u8;
    for (x, y) in ha.iter().zip(hb.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

pub const MESSAGE_MAX: usize = 1000;
pub const REASON_MAX: usize = 200;

pub fn is_staff_role(r: &str) -> bool {
    r == "moderator" || r == "pembimbing"
}

/// Message / warning body: trimmed, 1 to 1000 chars.
pub fn validate_message_body(raw: &str) -> Option<String> {
    let t = raw.trim();
    let n = t.chars().count();
    if n >= 1 && n <= MESSAGE_MAX {
        Some(t.to_string())
    } else {
        None
    }
}

/// Optional close reason: blank is None, over 200 chars is Err.
pub fn validate_reason(raw: Option<&str>) -> Result<Option<String>, ()> {
    match raw.map(str::trim) {
        None | Some("") => Ok(None),
        Some(t) if t.chars().count() <= REASON_MAX => Ok(Some(t.to_string())),
        Some(_) => Err(()),
    }
}

/// Anonymous label a member shows under inside a room.
pub fn member_label(role: &str) -> &'static str {
    match role {
        "ikhwan" => "Ikhwan",
        "akhwat" => "Akhwat",
        _ => "Peserta",
    }
}

/// Label for a staff member: "Moderator · Name".
pub fn staff_label(role: &str, name: Option<&str>) -> String {
    let r = if role == "pembimbing" {
        "Pembimbing"
    } else {
        "Moderator"
    };
    match name.map(str::trim) {
        Some(n) if !n.is_empty() => format!("{r} \u{b7} {n}"),
        _ => r.to_string(),
    }
}

/// A room is visible to its two members only once a staff member has joined.
pub fn room_visible_to_member(staff_joined: bool) -> bool {
    staff_joined
}

/// Demo/staff isolation: demo staff see only rooms of their own demo group;
/// real staff see only non-demo rooms.
pub fn staff_can_see_room(
    staff_group: Option<&str>,
    room_is_demo: bool,
    room_group: Option<&str>,
) -> bool {
    match staff_group {
        Some(g) => room_is_demo && room_group == Some(g),
        None => !room_is_demo,
    }
}

/// Posting rule. Returns the error code (400 rules_required, 409 room_not_open).
pub fn post_check(
    is_staff: bool,
    room_status: &str,
    rules_accepted: bool,
) -> Result<(), &'static str> {
    if is_staff {
        return if room_status == "closed" {
            Err("room_not_open")
        } else {
            Ok(())
        };
    }
    if room_status != "open" {
        return Err("room_not_open");
    }
    if !rules_accepted {
        return Err("rules_required");
    }
    Ok(())
}

/// Snapshot used when the live TLN stats are unavailable or fail the sanity check.
pub const TLN_SNAPSHOT: TlnProof = TlnProof {
    couples: 252,
    sessions: 21269,
    members: 60569,
    facilitators: 17,
};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TlnProof {
    pub couples: i64,
    pub sessions: i64,
    pub members: i64,
    pub facilitators: i64,
}

/// Map the upstream `get_landing_stats_v2` JSON to proof numbers.
/// Rejects any missing, non-integer, zero or negative value.
pub fn tln_proof_from_json(v: &serde_json::Value) -> Option<TlnProof> {
    let get = |k: &str| v.get(k).and_then(|x| x.as_i64()).filter(|n| *n > 0);
    Some(TlnProof {
        couples: get("successfulRooms")?,
        sessions: get("totalRooms")?,
        members: get("totalUsers")?,
        facilitators: get("activeFacilitators")?,
    })
}

pub const MASK_MIN_MS: u32 = 150;
pub const MASK_MAX_MS: u32 = 450;

/// Map 4 random bytes to a delay in `MASK_MIN_MS..=MASK_MAX_MS` (modulo bias is negligible for 32 bits).
pub fn mask_delay_ms(bytes: [u8; 4]) -> u32 {
    MASK_MIN_MS + u32::from_le_bytes(bytes) % (MASK_MAX_MS - MASK_MIN_MS + 1)
}

/// Compares two secrets without stopping at the first different byte.
pub fn same_secret(given: &str, expected: &str) -> bool {
    let (a, b) = (given.as_bytes(), expected.as_bytes());
    if a.len() != b.len() || b.is_empty() {
        return false;
    }
    a.iter().zip(b).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phones() {
        assert_eq!(
            normalize_phone("081234567890").as_deref(),
            Some("6281234567890")
        );
        assert_eq!(
            normalize_phone("81234567890").as_deref(),
            Some("6281234567890")
        );
        assert_eq!(
            normalize_phone("+62 812-3456-7890").as_deref(),
            Some("6281234567890")
        );
        assert_eq!(
            normalize_phone("6281234567890@s.whatsapp.net").as_deref(),
            Some("6281234567890")
        );
        assert_eq!(
            normalize_phone("6281234567890:12@s.whatsapp.net").as_deref(),
            Some("6281234567890")
        );
        assert_eq!(
            normalize_phone("0062812345678").as_deref(),
            Some("62812345678")
        );
        assert_eq!(normalize_phone("123"), None);
        assert_eq!(normalize_phone("abc"), None);
        assert_eq!(normalize_phone("1234567890123456"), None);
        assert_eq!(
            normalize_phone("620012345678").as_deref(),
            Some("620012345678")
        );
    }

    #[test]
    fn code_alphabet() {
        let c = code_from_bytes(&[0, 1, 31, 32, 255, 100]);
        assert_eq!(c.len(), 9);
        assert!(c.starts_with("SA-"));
        assert!(c[3..].bytes().all(|b| CODE_ALPHABET.contains(&b)));
        assert!(!CODE_ALPHABET.contains(&b'O') && !CODE_ALPHABET.contains(&b'I'));
        assert!(!CODE_ALPHABET.contains(&b'0') && !CODE_ALPHABET.contains(&b'1'));
    }

    #[test]
    fn extract() {
        assert_eq!(extract_code("sa-abc234").as_deref(), Some("SA-ABC234"));
        assert_eq!(
            extract_code("halo SA-ABC234 ya").as_deref(),
            Some("SA-ABC234")
        );
        assert_eq!(extract_code("SA-ABC23"), None);
        assert_eq!(extract_code("SA-ABC0O1"), None);
        assert_eq!(extract_code("hello"), None);
        assert_eq!(extract_code("é"), None);
    }

    #[test]
    fn matching() {
        assert!(can_match(Some("ikhwan"), Some("akhwat"), false));
        assert!(!can_match(Some("ikhwan"), Some("ikhwan"), false));
        assert!(!can_match(None, Some("akhwat"), false));
        assert!(!can_match(Some("ikhwan"), None, false));
        assert!(!can_match(Some("ikhwan"), Some("akhwat"), true));
    }

    #[test]
    fn validation() {
        assert_eq!(validate_name("  Ahmad ").as_deref(), Some("Ahmad"));
        assert_eq!(validate_name("   "), None);
        assert_eq!(validate_name(&"a".repeat(41)), None);
        assert!(validate_name(&"a".repeat(40)).is_some());
        assert_eq!(validate_label(None), Ok(None));
        assert_eq!(validate_label(Some("  ")), Ok(None));
        assert_eq!(validate_label(Some(" x ")), Ok(Some("x".into())));
        assert!(validate_label(Some(&"a".repeat(41))).is_err());
    }

    #[test]
    fn hashing() {
        assert_eq!(
            sha256_hex("abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert!(constant_time_eq("secret", "secret"));
        assert!(!constant_time_eq("secret", "secreT"));
        assert!(!constant_time_eq("secret", "secret2"));
    }

    #[test]
    fn room_rules() {
        assert_eq!(member_label("ikhwan"), "Ikhwan");
        assert_eq!(member_label("akhwat"), "Akhwat");
        assert_eq!(
            staff_label("moderator", Some("Sari")),
            "Moderator \u{b7} Sari"
        );
        assert_eq!(staff_label("pembimbing", None), "Pembimbing");
        assert!(!room_visible_to_member(false));
        assert!(room_visible_to_member(true));
        assert!(staff_can_see_room(Some("g1"), true, Some("g1")));
        assert!(!staff_can_see_room(Some("g1"), true, Some("g2")));
        assert!(!staff_can_see_room(Some("g1"), false, None));
        assert!(staff_can_see_room(None, false, None));
        assert!(!staff_can_see_room(None, true, Some("g1")));
        assert_eq!(post_check(false, "open", false), Err("rules_required"));
        assert_eq!(post_check(false, "open", true), Ok(()));
        assert_eq!(post_check(false, "closed", true), Err("room_not_open"));
        assert_eq!(post_check(false, "waiting", true), Err("room_not_open"));
        assert_eq!(post_check(true, "waiting", false), Ok(()));
        assert_eq!(post_check(true, "closed", false), Err("room_not_open"));
        assert_eq!(validate_message_body("  hi "), Some("hi".into()));
        assert_eq!(validate_message_body("   "), None);
        assert!(validate_message_body(&"a".repeat(1000)).is_some());
        assert_eq!(validate_message_body(&"a".repeat(1001)), None);
        assert_eq!(validate_reason(Some("")), Ok(None));
        assert!(validate_reason(Some(&"a".repeat(201))).is_err());
        assert!(is_staff_role("moderator") && !is_staff_role("admin"));
    }

    #[test]
    fn tln_proof_mapping() {
        let ok = serde_json::json!({"totalUsers":60569,"publishedCvs":4144,"totalRooms":21269,"completedRooms":5298,"successfulRooms":252,"activeFacilitators":17});
        assert_eq!(
            tln_proof_from_json(&ok),
            Some(TlnProof {
                couples: 252,
                sessions: 21269,
                members: 60569,
                facilitators: 17
            })
        );
        for k in [
            "successfulRooms",
            "totalRooms",
            "totalUsers",
            "activeFacilitators",
        ] {
            let mut missing = ok.clone();
            missing.as_object_mut().unwrap().remove(k);
            assert_eq!(tln_proof_from_json(&missing), None);
            let mut zero = ok.clone();
            zero[k] = serde_json::json!(0);
            assert_eq!(tln_proof_from_json(&zero), None);
            let mut neg = ok.clone();
            neg[k] = serde_json::json!(-5);
            assert_eq!(tln_proof_from_json(&neg), None);
            let mut s = ok.clone();
            s[k] = serde_json::json!("12");
            assert_eq!(tln_proof_from_json(&s), None);
        }
        assert_eq!(tln_proof_from_json(&serde_json::json!({})), None);
    }

    #[test]
    fn mask_delay_range() {
        assert_eq!(mask_delay_ms([0, 0, 0, 0]), 150);
        assert_eq!(mask_delay_ms([255, 255, 255, 255]) >= 150, true);
        for n in 0..5000u32 {
            let d = mask_delay_ms(n.wrapping_mul(2654435761).to_le_bytes());
            assert!((150..=450).contains(&d));
        }
        assert_eq!(mask_delay_ms(301u32.to_le_bytes()), 150);
        assert_eq!(mask_delay_ms(300u32.to_le_bytes()), 450);
    }
    #[test]
    fn same_secret_needs_exact_match() {
        assert!(same_secret("abc123", "abc123"));
        assert!(!same_secret("abc124", "abc123"));
        assert!(!same_secret("abc12", "abc123"));
        assert!(!same_secret("", ""));
    }
}
