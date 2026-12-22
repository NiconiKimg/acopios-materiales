use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_domain::OrigenPrecio;
use pedemonte_server::db::init_pool;
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::productos::{
    EntradaHistorialPrecio, ProductoResponse, ProductosPaginados, ResultadoImportacion,
    VistaPreviaImportacion,
};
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
        let _ = fs::remove_file(self.path.with_extension("db-wal"));
        let _ = fs::remove_file(self.path.with_extension("db-shm"));
    }
}

async fn send_json(
    app: &Router,
    method: Method,
    uri: &str,
    body: Option<Value>,
) -> (StatusCode, Vec<u8>) {
    let builder = Request::builder()
        .method(method)
        .uri(uri)
        .header(header::CONTENT_TYPE, "application/json");
    let request_body = match body {
        Some(value) => Body::from(value.to_string()),
        None => Body::empty(),
    };
    let response = app
        .clone()
        .oneshot(builder.body(request_body).expect("request válido"))
        .await
        .expect("respuesta HTTP");
    let status = response.status();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes()
        .to_vec();
    (status, bytes)
}

fn parse_json<T: DeserializeOwned>(bytes: &[u8]) -> T {
    serde_json::from_slice(bytes).expect("JSON válido")
}

#[tokio::test]
async fn crud_productos_historial_y_paginacion() {
    let db = TempDb::new("prod_crud");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));

    let (status, _) = send_json(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "80012",
            "descripcion": "CEMENTO",
            "precio_sin_iva_cts": -1,
            "precio_con_iva_cts": 100
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, bytes) = send_json(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "80012",
            "descripcion": "CEMENTO MEDIA BOLSA",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 578_512,
            "precio_con_iva_cts": 700_000
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let creado: ProductoResponse = parse_json(&bytes);
    assert!(!creado.es_precio_comodin);

    // Editar sin cambiar precio no agrega entrada repetida al historial
    let (status, _) = send_json(
        &app,
        Method::PUT,
        &format!("/productos/{}", creado.id),
        Some(json!({
            "codigo": "80012",
            "descripcion": "CEMENTO MEDIA BOLSA 25 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 578_512,
            "precio_con_iva_cts": 700_000
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // Editar cambiando precio registra entrada EDICION
    let (status, _) = send_json(
        &app,
        Method::PUT,
        &format!("/productos/{}", creado.id),
        Some(json!({
            "codigo": "80012",
            "descripcion": "CEMENTO MEDIA BOLSA 25 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 619_835,
            "precio_con_iva_cts": 750_000
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    let (status, hist_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/productos/{}/historial", creado.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let historial: Vec<EntradaHistorialPrecio> = parse_json(&hist_bytes);
    assert_eq!(historial.len(), 2);
    assert_eq!(historial[0].origen, OrigenPrecio::Edicion);
    assert_eq!(historial[0].precio_con_iva_cts, 750_000);
    assert_eq!(historial[1].origen, OrigenPrecio::Alta);
    assert_eq!(historial[1].precio_con_iva_cts, 700_000);

    let (_, list_bytes) = send_json(
        &app,
        Method::GET,
        "/productos?q=CEMENTO&categoria=CEMENTOS&page=1&page_size=10",
        None,
    )
    .await;
    let page: ProductosPaginados = parse_json(&list_bytes);
    assert_eq!(page.total, 1);

    pool.close().await;
}

#[tokio::test]
async fn tc_016_confirmar_importacion_conserva_ausentes_y_registra_historial() {
    let db = TempDb::new("tc016_confirm");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));

    let (_, p1_bytes) = send_json(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "A01",
            "descripcion": "ARENA FINA",
            "categoria": "ARIDOS",
            "precio_sin_iva_cts": 100_000,
            "precio_con_iva_cts": 121_000
        })),
    )
    .await;
    let p1: ProductoResponse = parse_json(&p1_bytes);

    let (_, ausente_bytes) = send_json(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "AUS99",
            "descripcion": "PRODUCTO AUSENTE EN LISTA",
            "precio_sin_iva_cts": 10_000,
            "precio_con_iva_cts": 12_100
        })),
    )
    .await;
    let ausente: ProductoResponse = parse_json(&ausente_bytes);

    let (status, res_bytes) = send_json(
        &app,
        Method::POST,
        "/productos/importar/confirmar",
        Some(json!({
            "items": [
                {
                    "codigo": "A01",
                    "descripcion": "ARENA FINA",
                    "categoria": "ARIDOS",
                    "precio_sin_iva_cts": 110_000,
                    "precio_con_iva_cts": 133_100,
                    "producto_existente_id": p1.id,
                    "resolucion": "ACTUALIZAR_EXISTENTE"
                },
                {
                    "codigo": "COM01",
                    "descripcion": "SEÑA COMODIN",
                    "categoria": "VARIOS",
                    "precio_sin_iva_cts": 1,
                    "precio_con_iva_cts": 1,
                    "producto_existente_id": null,
                    "resolucion": "CREAR_NUEVO"
                },
                {
                    "codigo": "DUP01",
                    "descripcion": "DUPLICADO OMITIDO",
                    "categoria": null,
                    "precio_sin_iva_cts": 500,
                    "precio_con_iva_cts": 605,
                    "producto_existente_id": null,
                    "resolucion": "OMITIR"
                }
            ]
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let res: ResultadoImportacion = parse_json(&res_bytes);
    assert_eq!(res.creados, 1);
    assert_eq!(res.actualizados, 1);
    assert_eq!(res.omitidos, 1);

    // El producto ausente no se elimina automáticamente
    let (status, _) = send_json(
        &app,
        Method::GET,
        &format!("/productos/{}", ausente.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // El actualizado tiene entrada IMPORTACION en historial
    let (_, hist_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/productos/{}/historial", p1.id),
        None,
    )
    .await;
    let hist: Vec<EntradaHistorialPrecio> = parse_json(&hist_bytes);
    assert_eq!(hist[0].origen, OrigenPrecio::Importacion);
    assert_eq!(hist[0].precio_con_iva_cts, 133_100);

    pool.close().await;
}

#[tokio::test]
async fn tc_016_preview_lista_real_si_esta_disponible() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
        .join("LISTA0112.xlsx");
    if !path.exists() {
        return;
    }

    let db = TempDb::new("tc016_real");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));

    let bytes = std::fs::read(&path).expect("lectura xlsx");
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri("/productos/importar/preview")
                .header(
                    header::CONTENT_TYPE,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
                .body(Body::from(bytes.clone()))
                .expect("request"),
        )
        .await
        .expect("respuesta");

    assert_eq!(response.status(), StatusCode::OK);
    let body = response
        .into_body()
        .collect()
        .await
        .expect("body")
        .to_bytes();
    let preview: VistaPreviaImportacion = parse_json(&body);

    assert_eq!(preview.resumen.errores, 0);
    assert!(preview.resumen.duplicados > 0);
    assert!(preview.resumen.nuevos > 2000);

    // Primera carga creando todos como separados
    let items_confirm: Vec<Value> = preview
        .items
        .into_iter()
        .filter_map(|item| {
            Some(json!({
                "codigo": item.codigo,
                "descripcion": item.descripcion,
                "categoria": item.categoria,
                "precio_sin_iva_cts": item.precio_sin_iva_cts?,
                "precio_con_iva_cts": item.precio_con_iva_cts?,
                "producto_existente_id": null,
                "resolucion": "CREAR_NUEVO"
            }))
        })
        .collect();
    let (status, _) = send_json(
        &app,
        Method::POST,
        "/productos/importar/confirmar",
        Some(json!({ "items": items_confirm })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);

    // Segunda preview sobre la misma lista: los 16 códigos compartidos se emparejan solos
    let response2 = app
        .oneshot(
            Request::builder()
                .method(Method::POST)
                .uri("/productos/importar/preview")
                .header(
                    header::CONTENT_TYPE,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
                .body(Body::from(bytes))
                .expect("request 2"),
        )
        .await
        .expect("respuesta 2");
    assert_eq!(response2.status(), StatusCode::OK);
    let body2 = response2
        .into_body()
        .collect()
        .await
        .expect("body 2")
        .to_bytes();
    let preview2: VistaPreviaImportacion = parse_json(&body2);
    assert_eq!(preview2.resumen.duplicados, 0);
    assert_eq!(preview2.resumen.nuevos, 0);
    assert_eq!(preview2.resumen.modificados, 0);
    assert_eq!(preview2.resumen.errores, 0);

    pool.close().await;
}
