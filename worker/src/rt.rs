//! Runtime helpers that need the JS environment (randomness, clock).

use crate::logic::hex;
use js_sys::{Date, Function, Reflect, Uint8Array};
use wasm_bindgen::{JsCast, JsValue};

/// Fill a buffer from Web Crypto `crypto.getRandomValues`.
pub fn random_bytes(buf: &mut [u8]) {
    let global = js_sys::global();
    let crypto = Reflect::get(&global, &JsValue::from_str("crypto")).expect("crypto missing");
    let f: Function = Reflect::get(&crypto, &JsValue::from_str("getRandomValues"))
        .expect("getRandomValues missing")
        .dyn_into()
        .expect("getRandomValues not a function");
    // getRandomValues caps at 65536 bytes per call; we only ever ask for a few.
    let arr = Uint8Array::new_with_length(buf.len() as u32);
    f.call1(&crypto, &arr).expect("getRandomValues failed");
    arr.copy_to(buf);
}

/// Random URL-safe (hex) string with `n` bytes of entropy.
pub fn random_hex(n: usize) -> String {
    let mut b = vec![0u8; n];
    random_bytes(&mut b);
    hex(&b)
}

pub fn now_ms() -> f64 {
    Date::now()
}

pub fn iso_from_ms(ms: f64) -> String {
    Date::new(&JsValue::from_f64(ms))
        .to_iso_string()
        .as_string()
        .unwrap_or_default()
}

pub fn now_iso() -> String {
    iso_from_ms(now_ms())
}

pub fn iso_in_minutes(m: f64) -> String {
    iso_from_ms(now_ms() + m * 60_000.0)
}

pub fn iso_in_days(d: f64) -> String {
    iso_in_minutes(d * 24.0 * 60.0)
}
