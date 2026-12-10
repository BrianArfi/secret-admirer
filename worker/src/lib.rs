use worker::*;

mod handlers;
pub mod logic;
pub mod replies;
mod rt;

#[event(fetch)]
async fn fetch(req: Request, env: Env, ctx: Context) -> Result<Response> {
    Ok(handlers::handle(req, env, ctx).await)
}

