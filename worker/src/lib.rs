use worker::*;

mod handlers;
pub mod logic;
pub mod replies;
mod rt;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    Ok(handlers::handle(req, env).await)
}

