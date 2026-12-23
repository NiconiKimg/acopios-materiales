use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_server::clientes::{ClienteResumen, ClientesPaginados};
use pedemonte_server::db::init_pool;
use pedemonte_server::economia::AlertasInicioResponse;
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::obras::{ObraResponse, ObraSelectorItem};
use pedemonte_server::productos::{ProductoResponse, ProductosPaginados};
use serde::de::DeserializeOwned;
use serde_json::{Value, json};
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

async fn send(
    app: &Router,
    method: Method,
    uri: &str,
    body: Option<Value>,
) -> (StatusCode, Vec<u8>) {
    let req_body = body.map_or_else(Body::empty, |v| Body::from(v.to_string()));
    let res = app
        .clone()
        .oneshot(
            Request::builder()
                .method(method)
                .uri(uri)
                .header(header::CONTENT_TYPE, "application/json")
                .body(req_body)
                .expect("request"),
        )
        .await
        .expect("response");
    let status = res.status();
    let bytes = res
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes()
        .to_vec();
    (status, bytes)
}

fn parse<T: DeserializeOwned>(bytes: &[u8]) -> T {
    serde_json::from_slice(bytes).expect("json válido")
}

#[tokio::test]
async fn busqueda_sin_tildes_orden_clientes_selector_obras_y_alertas_inicio() {
    let db = TempDb::new("pedemonte_search_alertas");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));

    let (_, c1_b) = send(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Martín",
            "apellido": "Gómez",
            "es_persona_juridica": false,
            "dni_cuit": "20111222",
            "telefono": "3415001122"
        })),
    )
    .await;
    let c1: ClienteResumen = parse(&c1_b);

    let (_, c2_b) = send(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Sofía",
            "apellido": "Benítez",
            "es_persona_juridica": false,
            "dni_cuit": "27333444",
            "telefono": "3415003344"
        })),
    )
    .await;
    let c2: ClienteResumen = parse(&c2_b);

    let (_, o1_b) = send(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", c1.id),
        Some(json!({ "nombre": "Casa Álamos", "direccion": "Mitre 100" })),
    )
    .await;
    let o1: ObraResponse = parse(&o1_b);

    let (_, _) = send(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", c1.id),
        Some(json!({ "nombre": "Depósito Sur", "direccion": "Ruta 11" })),
    )
    .await;

    let (_, p_b) = send(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "AR01",
            "descripcion": "ARENA COMÚN",
            "categoria": "ÁRIDOS",
            "precio_sin_iva_cts": 100_000,
            "precio_con_iva_cts": 121_000
        })),
    )
    .await;
    let prod: ProductoResponse = parse(&p_b);

    // Buscar sin tildes y en orden "nombre apellido"
    let (st_c, cli_res_b) = send(&app, Method::GET, "/clientes?q=martin%20gomez", None).await;
    assert_eq!(st_c, StatusCode::OK);
    let cli_res: ClientesPaginados = parse(&cli_res_b);
    assert_eq!(cli_res.total, 1);
    assert_eq!(cli_res.items[0].id, c1.id);

    // Orden por cantidad de obras
    let (_, sort_b) = send(&app, Method::GET, "/clientes?sort=mas_obras", None).await;
    let sorted: ClientesPaginados = parse(&sort_b);
    assert_eq!(sorted.items[0].id, c1.id);
    assert_eq!(sorted.items[1].id, c2.id);

    // Productos sin tildes en categoría y descripción
    let (_, prod_res_b) = send(&app, Method::GET, "/productos?q=aridos", None).await;
    let prod_res: ProductosPaginados = parse(&prod_res_b);
    assert_eq!(prod_res.total, 1);

    // Selector de obras
    let (st_o, obras_b) = send(&app, Method::GET, "/obras", None).await;
    assert_eq!(st_o, StatusCode::OK);
    let obras: Vec<ObraSelectorItem> = parse(&obras_b);
    assert_eq!(obras.len(), 2);

    // Acopio antiguo (> 90 días) sin pago -> genera deuda Y alerta de antigüedad
    let (st_ac, _) = send(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", o1.id),
        Some(json!({
            "fecha": "2026-01-10",
            "items": [{ "producto_id": prod.id, "cantidad_m": 5_000 }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);

    let (st_al, al_b) = send(&app, Method::GET, "/inicio/alertas", None).await;
    assert_eq!(st_al, StatusCode::OK);
    let alertas: AlertasInicioResponse = parse(&al_b);
    assert_eq!(alertas.obras_con_deuda.len(), 1);
    assert_eq!(alertas.obras_con_deuda[0].deuda_total_cts, 605_000);
    assert_eq!(alertas.acopios_antiguos.len(), 1);
    assert!(alertas.acopios_antiguos[0].dias_sin_retiro >= 90);
}
