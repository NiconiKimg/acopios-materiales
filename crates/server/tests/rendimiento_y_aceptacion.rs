use std::fs;
use std::path::PathBuf;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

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
        let path = std::env::temp_dir().join(format!("{prefix}_{}_{nanos}.db", std::process::id()));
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
        let _ = fs::remove_file(self.path.with_extension("db-wal"));
        let _ = fs::remove_file(self.path.with_extension("db-shm"));
    }
}

#[tokio::test]
async fn rnf_014_latencia_consultas_y_tc_020_contrato_version() {
    let db = TempDb::new("pedemonte_perf");
    let pool = init_pool(&db.url()).await.expect("pool");

    let mut tx = pool.begin().await.expect("tx");
    let mut cliente_ids = Vec::with_capacity(100);
    for i in 1..=100_i64 {
        let id: i64 = sqlx::query_scalar(
            "INSERT INTO clientes (nombre_razon_social, apellido, dni_cuit, telefono, activo, creado_en, actualizado_en)
             VALUES (?, ?, ?, ?, 1, '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')
             RETURNING id",
        )
        .bind(format!("Cliente {i:03}"))
        .bind(format!("Apellido {i:03}"))
        .bind(format!("2040{i:06}"))
        .bind(format!("341500{i:04}"))
        .fetch_one(&mut *tx)
        .await
        .expect("insert cliente");
        cliente_ids.push(id);
    }

    for i in 1..=150_i64 {
        let cid = cliente_ids[((i - 1) % 100) as usize];
        sqlx::query(
            "INSERT INTO obras (cliente_id, nombre, direccion, estado, creado_en, actualizado_en)
             VALUES (?, ?, ?, 'ACTIVA', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')",
        )
        .bind(cid)
        .bind(format!("Obra Prueba {i:03}"))
        .bind(format!("Calle Falsa {i}0"))
        .execute(&mut *tx)
        .await
        .expect("insert obra");
    }

    for i in 1..=200_i64 {
        sqlx::query(
            "INSERT INTO productos (codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en)
             VALUES (?, ?, 'MATERIALES', ?, ?, 1, '2026-12-01T10:00:00Z')",
        )
        .bind(format!("P{i:04}"))
        .bind(format!("MATERIAL CONSTRUCCION {i:03}"))
        .bind(100_000 + i * 500)
        .bind(121_000 + i * 605)
        .execute(&mut *tx)
        .await
        .expect("insert producto");
    }
    tx.commit().await.expect("commit seed");

    let app = build_router(AppState::new(pool.clone()));

    for path in ["/health", "/version"] {
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri(path)
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(res.status(), StatusCode::OK);
        let bytes = res.into_body().collect().await.expect("body").to_bytes();
        let status: ServerStatus = serde_json::from_slice(&bytes).expect("json ServerStatus");
        assert_eq!(status.status, "ok");
        assert_eq!(status.app_version, APP_VERSION);
        assert_eq!(status.min_client_version, MIN_CLIENT_VERSION);
        assert_eq!(status.schema_version, "0003");
    }

    for uri in [
        "/clientes?q=cliente%2005&page=1&page_size=20",
        "/productos?q=material%2012&page=1&page_size=20",
        "/movimientos?page=1&page_size=20",
    ] {
        let start = Instant::now();
        let res = app
            .clone()
            .oneshot(
                Request::builder()
                    .uri(uri)
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        let elapsed = start.elapsed();
        assert_eq!(res.status(), StatusCode::OK, "uri {uri}");
        assert!(
            elapsed.as_millis() < 300,
            "consulta {uri} supero 300 ms: {} ms",
            elapsed.as_millis()
        );
    }

    pool.close().await;
}
