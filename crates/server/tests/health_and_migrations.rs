use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use pedemonte_server::db::init_pool;
use pedemonte_server::http::{AppState, ServerStatus, build_router};
use pedemonte_server::{APP_VERSION, MIN_CLIENT_VERSION};
use tower::ServiceExt;

struct TempDb {
    path: PathBuf,
}

impl TempDb {
    fn new(prefix: &str) -> Self {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let pid = std::process::id();
        let path = std::env::temp_dir().join(format!("{prefix}_{pid}_{nanos}.db"));
        Self { path }
    }

    fn url(&self) -> String {
        format!(
            "sqlite://{}",
            self.path.to_string_lossy().replace('\\', "/")
        )
    }
}

impl Drop for TempDb {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
        let wal = self.path.with_extension("db-wal");
        let shm = self.path.with_extension("db-shm");
        let _ = fs::remove_file(wal);
        let _ = fs::remove_file(shm);
    }
}

#[tokio::test]
async fn inicializa_sqlite_wal_tablas_y_endpoints_de_estado() {
    let temp_db = TempDb::new("pedemonte_test");
    let pool = init_pool(&temp_db.url())
        .await
        .expect("init_pool debe aplicar pragmas y migraciones");

    let journal_mode: String = sqlx::query_scalar("PRAGMA journal_mode;")
        .fetch_one(&pool)
        .await
        .expect("consulta journal_mode");
    assert_eq!(journal_mode.to_lowercase(), "wal");

    let foreign_keys: i64 = sqlx::query_scalar("PRAGMA foreign_keys;")
        .fetch_one(&pool)
        .await
        .expect("consulta foreign_keys");
    assert_eq!(foreign_keys, 1);

    let table_names: Vec<String> = sqlx::query_scalar(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name != '_sqlx_migrations' ORDER BY name",
    )
    .fetch_all(&pool)
    .await
    .expect("consulta tablas");

    let expected_tables = vec![
        "acopios",
        "clientes",
        "configuracion_negocio",
        "detalles_entrega",
        "entregas",
        "entregas_directas",
        "historial_precios",
        "imputaciones_aportes",
        "movimientos",
        "obras",
        "pagos_aportes",
        "productos",
        "registros_backup",
        "registros_correccion",
    ];
    assert_eq!(table_names, expected_tables);

    let (nombre, direccion, cuit): (String, String, String) = sqlx::query_as(
        "SELECT nombre_comercial, direccion, cuit FROM configuracion_negocio WHERE id = 1",
    )
    .fetch_one(&pool)
    .await
    .expect("configuracion inicial de negocio");
    assert_eq!(nombre, "Pedemonte Materiales");
    assert_eq!(direccion, "Silvestre Begnis 1050");
    assert_eq!(cuit, "30-71655456-9");

    let app = build_router(AppState::new(pool.clone()));

    for path in ["/health", "/version"] {
        let response = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri(path)
                    .body(Body::empty())
                    .expect("request valido"),
            )
            .await
            .expect("respuesta HTTP");
        assert_eq!(response.status(), StatusCode::OK);

        let body = response
            .into_body()
            .collect()
            .await
            .expect("lectura de body")
            .to_bytes();
        let payload: ServerStatus =
            serde_json::from_slice(&body).expect("JSON valido de ServerStatus");

        assert_eq!(payload.status, "ok");
        assert_eq!(payload.app_version, APP_VERSION);
        assert_eq!(payload.min_client_version, MIN_CLIENT_VERSION);
        assert_eq!(payload.schema_version, "0001");
    }

    pool.close().await;
}
