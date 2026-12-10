//! Edge for secretadmirer.brianarfi.com.
//!
//! The brianarfi.com zone lives in a different Cloudflare account from the app, and Cloudflare
//! only attaches a custom domain to a Worker in the same account. So this small Worker sits on
//! the domain and passes every request to the app on workers.dev, unchanged, along with the
//! visitor's IP (the app trusts that header only with the shared EDGE_SECRET).
use worker::*;

const ORIGIN: &str = "https://secret-admirer.brianarfi.workers.dev";

/// Headers the next hop sets again by itself, or that would let a visitor pose as the edge.
const DROP: [&str; 11] = [
    "host",
    "cf-connecting-ip",
    "cf-ipcountry",
    "cf-ray",
    "cf-visitor",
    "cf-worker",
    "cdn-loop",
    "x-forwarded-for",
    "x-real-ip",
    "x-sa-edge",
    "x-sa-client-ip",
];

#[event(fetch)]
async fn fetch(mut req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let url = req.url()?;
    let mut target = Url::parse(ORIGIN)?;
    target.set_path(url.path());
    target.set_query(url.query());

    let headers = Headers::new();
    for (name, value) in req.headers().entries() {
        if !DROP.contains(&name.as_str()) {
            headers.set(&name, &value)?;
        }
    }
    if let Some(ip) = req.headers().get("CF-Connecting-IP")? {
        headers.set("X-SA-Client-IP", &ip)?;
    }
    if let Ok(secret) = env.secret("EDGE_SECRET") {
        headers.set("X-SA-Edge", &secret.to_string())?;
    }

    let method = req.method();
    let mut init = RequestInit::new();
    init.with_method(method.clone())
        .with_headers(headers)
        .with_redirect(RequestRedirect::Manual);
    if !matches!(method, Method::Get | Method::Head) {
        let body = req.bytes().await?;
        if !body.is_empty() {
            init.with_body(Some(js_sys::Uint8Array::from(body.as_slice()).into()));
        }
    }
    Fetch::Request(Request::new_with_init(target.as_str(), &init)?)
        .send()
        .await
}
