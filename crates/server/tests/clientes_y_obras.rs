use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_domain::{AccionBajaCliente, EstadoObra};
use pedemonte_server::clientes::{
    ClienteDetalle, ClienteResumen, ClientesPaginados, ResultadoBajaCliente,
};
use pedemonte_server::db::init_pool;
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::obras::ObraResponse;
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
        .expect("lectura de body")
        .to_bytes()
        .to_vec();
    (status, bytes)
}

fn parse_json<T: DeserializeOwned>(bytes: &[u8]) -> T {
    serde_json::from_slice(bytes).expect("JSON válido")
}

#[tokio::test]
async fn tc_001_alta_persona_fisica_juridica_y_unicidad_dni_cuit() {
    let db = TempDb::new("tc001");
    let pool = init_pool(&db.url()).await.expect("pool inicializado");
    let app = build_router(AppState::new(pool.clone()));

    let (status, _) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Ana",
            "es_persona_juridica": false,
            "dni_cuit": "30111222",
            "telefono": "3415551111"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, bytes) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Ana",
            "apellido": "Gómez",
            "es_persona_juridica": false,
            "dni_cuit": "30111222",
            "telefono": "3415551111",
            "apodo": "Anita"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let ana: ClienteResumen = parse_json(&bytes);
    assert_eq!(ana.apellido.as_deref(), Some("Gómez"));
    assert!(ana.activo);

    let (status, bytes) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Corralón Norte SA",
            "apellido": "",
            "es_persona_juridica": true,
            "dni_cuit": "30-71000000-1",
            "telefono": "3414449999"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let empresa: ClienteResumen = parse_json(&bytes);
    assert_eq!(empresa.apellido, None);

    // Duplicado en alta
    let (status, _) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Otra",
            "apellido": "Persona",
            "es_persona_juridica": false,
            "dni_cuit": "30111222",
            "telefono": "3415552222"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    // Duplicado al editar otro cliente
    let (status, _) = send_json(
        &app,
        Method::PUT,
        &format!("/clientes/{}", empresa.id),
        Some(json!({
            "nombre_razon_social": "Corralón Norte SA",
            "es_persona_juridica": true,
            "dni_cuit": "30111222",
            "telefono": "3414449999"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    pool.close().await;
}

#[tokio::test]
async fn tc_002_baja_fisica_baja_logica_y_reactivacion() {
    let db = TempDb::new("tc002");
    let pool = init_pool(&db.url()).await.expect("pool inicializado");
    let app = build_router(AppState::new(pool.clone()));

    let (_, sin_obras_bytes) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Pedro",
            "apellido": "Luján",
            "es_persona_juridica": false,
            "dni_cuit": "20111111",
            "telefono": "3415001111"
        })),
    )
    .await;
    let sin_obras: ClienteResumen = parse_json(&sin_obras_bytes);

    let (status, baja_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/baja", sin_obras.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let res_fisica: ResultadoBajaCliente = parse_json(&baja_bytes);
    assert_eq!(res_fisica.accion, AccionBajaCliente::EliminacionFisica);

    let (status, _) = send_json(
        &app,
        Method::GET,
        &format!("/clientes/{}", sin_obras.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (_, con_obra_bytes) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Lucía",
            "apellido": "Funes",
            "es_persona_juridica": false,
            "dni_cuit": "27222222",
            "telefono": "3415002222"
        })),
    )
    .await;
    let con_obra: ClienteResumen = parse_json(&con_obra_bytes);

    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", con_obra.id),
        Some(json!({
            "nombre": "Casa Funes",
            "direccion": "Eva Perón 5500"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (status, baja_logica_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/baja", con_obra.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let res_logica: ResultadoBajaCliente = parse_json(&baja_logica_bytes);
    assert_eq!(res_logica.accion, AccionBajaCliente::BajaLogica);

    // No aparece en el listado activo por defecto, pero sí con incluir_inactivos=true
    let (_, activos_bytes) = send_json(&app, Method::GET, "/clientes", None).await;
    let activos: ClientesPaginados = parse_json(&activos_bytes);
    assert_eq!(activos.total, 0);

    let (_, todos_bytes) =
        send_json(&app, Method::GET, "/clientes?incluir_inactivos=true", None).await;
    let todos: ClientesPaginados = parse_json(&todos_bytes);
    assert_eq!(todos.total, 1);
    assert!(!todos.items[0].activo);

    // No admite nuevas obras estando inactivo
    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", con_obra.id),
        Some(json!({
            "nombre": "Depósito",
            "direccion": "Ruta 11 km 4"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT);

    // Reactivar permite volver a operar
    let (status, reactivado_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/reactivar", con_obra.id),
        None,
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let reactivado: ClienteResumen = parse_json(&reactivado_bytes);
    assert!(reactivado.activo);

    pool.close().await;
}

#[tokio::test]
async fn tc_003_multiples_obras_edicion_busqueda_y_paginacion() {
    let db = TempDb::new("tc003");
    let pool = init_pool(&db.url()).await.expect("pool inicializado");
    let app = build_router(AppState::new(pool.clone()));

    let (_, cliente_bytes) = send_json(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Carlos",
            "apellido": "Ríos",
            "es_persona_juridica": false,
            "dni_cuit": "20333333",
            "telefono": "3415003333"
        })),
    )
    .await;
    let carlos: ClienteResumen = parse_json(&cliente_bytes);

    // Dirección obligatoria
    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", carlos.id),
        Some(json!({
            "nombre": "Obra sin dirección",
            "direccion": "   "
        })),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);

    let (status, obra1_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", carlos.id),
        Some(json!({
            "nombre": "Casa Baigorria",
            "direccion": "San Martín 1200"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let obra1: ObraResponse = parse_json(&obra1_bytes);
    assert_eq!(obra1.estado, EstadoObra::Activa);

    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", carlos.id),
        Some(json!({
            "nombre": "Local Centro",
            "direccion": "Córdoba 800",
            "observaciones": "Entrega por la mañana"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (status, obra_act_bytes) = send_json(
        &app,
        Method::PUT,
        &format!("/obras/{}", obra1.id),
        Some(json!({
            "nombre": "Casa Baigorria",
            "direccion": "San Martín 1200",
            "observaciones": "Terminada",
            "estado": "FINALIZADA"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::OK);
    let obra_act: ObraResponse = parse_json(&obra_act_bytes);
    assert_eq!(obra_act.estado, EstadoObra::Finalizada);

    let (status, detalle_bytes) =
        send_json(&app, Method::GET, &format!("/clientes/{}", carlos.id), None).await;
    assert_eq!(status, StatusCode::OK);
    let detalle: ClienteDetalle = parse_json(&detalle_bytes);
    assert_eq!(detalle.cliente.cantidad_obras, 2);
    assert_eq!(detalle.obras.len(), 2);
    assert_eq!(detalle.obras[0].estado, EstadoObra::Activa);
    assert_eq!(detalle.obras[1].estado, EstadoObra::Finalizada);

    // Búsqueda y paginación SQL
    for i in 0..3 {
        let _ = send_json(
            &app,
            Method::POST,
            "/clientes",
            Some(json!({
                "nombre_razon_social": format!("Obrero {i}"),
                "apellido": "Paginacion",
                "es_persona_juridica": false,
                "dni_cuit": format!("2099900{i}"),
                "telefono": "3416000000"
            })),
        )
        .await;
    }

    let (_, pag_bytes) = send_json(
        &app,
        Method::GET,
        "/clientes?q=Paginacion&page=2&page_size=2",
        None,
    )
    .await;
    let pag: ClientesPaginados = parse_json(&pag_bytes);
    assert_eq!(pag.total, 3);
    assert_eq!(pag.page, 2);
    assert_eq!(pag.items.len(), 1);

    pool.close().await;
}
