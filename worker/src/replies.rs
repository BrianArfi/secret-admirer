//! WhatsApp reply strings (Indonesian). All copy lives here.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum InboundResult {
    Verified,
    UnknownCode,
    Expired,
    AlreadyUsed,
}

impl InboundResult {
    pub fn as_str(self) -> &'static str {
        match self {
            InboundResult::Verified => "verified",
            InboundResult::UnknownCode => "unknown_code",
            InboundResult::Expired => "expired",
            InboundResult::AlreadyUsed => "already_used",
        }
    }
}

pub const REPLY_VERIFIED: &str =
    "Alhamdulillah, nomor kamu sudah terverifikasi di Secret Admirer. Balik lagi ke aplikasinya untuk lanjut: https://secret-admirer.brianarfi.workers.dev";
pub const REPLY_UNKNOWN_CODE: &str =
    "Kodenya tidak cocok. Salin kode terbaru dari aplikasi Secret Admirer (format SA-XXXXXX), lalu kirim lagi.";
pub const REPLY_EXPIRED: &str =
    "Kode ini sudah kedaluwarsa. Minta kode baru di aplikasi Secret Admirer, lalu kirim lagi.";
pub const REPLY_ALREADY_USED: &str =
    "Kode ini sudah dipakai. Kalau kamu belum masuk, minta kode baru di aplikasi Secret Admirer.";

pub fn reply_for(r: InboundResult) -> &'static str {
    match r {
        InboundResult::Verified => REPLY_VERIFIED,
        InboundResult::UnknownCode => REPLY_UNKNOWN_CODE,
        InboundResult::Expired => REPLY_EXPIRED,
        InboundResult::AlreadyUsed => REPLY_ALREADY_USED,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn each_result_has_distinct_reply() {
        let all = [
            InboundResult::Verified,
            InboundResult::UnknownCode,
            InboundResult::Expired,
            InboundResult::AlreadyUsed,
        ];
        for (i, a) in all.iter().enumerate() {
            assert!(!reply_for(*a).is_empty());
            for b in &all[i + 1..] {
                assert_ne!(reply_for(*a), reply_for(*b));
                assert_ne!(a.as_str(), b.as_str());
            }
        }
        assert_eq!(InboundResult::AlreadyUsed.as_str(), "already_used");
        assert!(reply_for(InboundResult::Verified).starts_with("Alhamdulillah"));
    }
}
