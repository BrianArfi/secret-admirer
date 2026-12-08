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
            if tail.iter().all(|c| c.is_ascii() && CODE_ALPHABET.contains(&(*c as u8))) {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phones() {
        assert_eq!(normalize_phone("081234567890").as_deref(), Some("6281234567890"));
        assert_eq!(normalize_phone("81234567890").as_deref(), Some("6281234567890"));
        assert_eq!(normalize_phone("+62 812-3456-7890").as_deref(), Some("6281234567890"));
        assert_eq!(normalize_phone("6281234567890@s.whatsapp.net").as_deref(), Some("6281234567890"));
        assert_eq!(normalize_phone("6281234567890:12@s.whatsapp.net").as_deref(), Some("6281234567890"));
        assert_eq!(normalize_phone("0062812345678").as_deref(), Some("62812345678"));
        assert_eq!(normalize_phone("123"), None);
        assert_eq!(normalize_phone("abc"), None);
        assert_eq!(normalize_phone("1234567890123456"), None);
        assert_eq!(normalize_phone("620012345678").as_deref(), Some("620012345678"));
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
        assert_eq!(extract_code("halo SA-ABC234 ya").as_deref(), Some("SA-ABC234"));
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
}
