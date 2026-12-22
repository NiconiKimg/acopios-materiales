use std::env;
use std::net::SocketAddr;

use pedemonte_server::db::init_pool;
use pedemonte_server::http::{AppState, build_router};
use tokio::net::TcpListener;
use tracing::{error, info};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();

    let db_path = env::var("PEDEMONTE_DB_PATH").unwrap_or_else(|_| "pedemonte.db".to_owned());
    let db_url = if db_path.starts_with("sqlite:") {
        db_path
    } else {
        format!("sqlite://{db_path}")
    };

    let bind_addr = env::var("PEDEMONTE_BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:3030".to_owned());
    let addr: SocketAddr = match bind_addr.parse() {
        Ok(addr) => addr,
        Err(err) => {
            error!("Dirección de escucha inválida '{bind_addr}': {err}");
            std::process::exit(1);
        }
    };

    let pool = match init_pool(&db_url).await {
        Ok(pool) => pool,
        Err(err) => {
            error!("No se pudo inicializar la base de datos '{db_url}': {err}");
            std::process::exit(1);
        }
    };

    let app = build_router(AppState::new(pool));
    let listener = match TcpListener::bind(addr).await {
        Ok(listener) => listener,
        Err(err) => {
            error!("No se pudo abrir el puerto {addr}: {err}");
            std::process::exit(1);
        }
    };

    info!(
        "pedemonte-server {} escuchando en http://{}",
        pedemonte_server::APP_VERSION,
        addr
    );

    if let Err(err) = axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
    {
        error!("Error en la ejecución del servidor: {err}");
        std::process::exit(1);
    }
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    info!("Señal de cierre recibida, deteniendo pedemonte-server");
}
