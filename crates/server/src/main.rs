use std::env;
use std::fs;
use std::net::SocketAddr;
use std::path::PathBuf;

use pedemonte_server::backups::{backup_pre_migracion_si_necesario, iniciar_planificador_backups};
use pedemonte_server::db::{current_schema_version, init_pool};
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::lan_discovery::{DEFAULT_DISCOVERY_PORT, iniciar_descubrimiento_lan};
use tokio::net::TcpListener;
use tracing::{error, info, warn};

fn resolve_data_dir() -> PathBuf {
    if let Ok(dir) = env::var("PEDEMONTE_DATA_DIR") {
        let trimmed = dir.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    PathBuf::from(".")
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .init();

    let data_dir = resolve_data_dir();
    if let Err(err) = fs::create_dir_all(&data_dir) {
        error!(
            "No se pudo crear la carpeta de datos '{}': {err}",
            data_dir.display()
        );
        std::process::exit(1);
    }

    let db_path = env::var("PEDEMONTE_DB_PATH")
        .unwrap_or_else(|_| data_dir.join("pedemonte.db").to_string_lossy().into_owned());
    let db_url = if db_path.starts_with("sqlite:") {
        db_path
    } else {
        format!("sqlite://{}", db_path.replace('\\', "/"))
    };

    let bind_addr = env::var("PEDEMONTE_BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:3030".to_owned());
    let addr: SocketAddr = match bind_addr.parse() {
        Ok(addr) => addr,
        Err(err) => {
            error!("Dirección de escucha inválida '{bind_addr}': {err}");
            std::process::exit(1);
        }
    };

    if let Err(err) = backup_pre_migracion_si_necesario(&db_url, &data_dir).await {
        error!("No se pudo completar el backup previo a migraciones: {err}");
        std::process::exit(1);
    }

    let pool = match init_pool(&db_url).await {
        Ok(pool) => pool,
        Err(err) => {
            error!("No se pudo inicializar la base de datos '{db_url}': {err}");
            std::process::exit(1);
        }
    };

    let schema_version = current_schema_version(&pool)
        .await
        .unwrap_or_else(|_| pedemonte_server::SCHEMA_VERSION.to_owned());

    let state = AppState::with_paths(pool, db_url, data_dir);
    iniciar_planificador_backups(state.clone());

    let discovery_port = env::var("PEDEMONTE_DISCOVERY_PORT")
        .ok()
        .and_then(|v| v.parse::<u16>().ok())
        .unwrap_or(DEFAULT_DISCOVERY_PORT);
    if let Err(err) =
        iniciar_descubrimiento_lan(addr.ip(), discovery_port, addr.port(), schema_version).await
    {
        warn!("Descubrimiento LAN UDP desactivado: {err}");
    }

    let app = build_router(state);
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
