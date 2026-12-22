use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_domain::{MedioPago, OrigenPrecio};
use pedemonte_server::clientes::ClienteResumen;
use pedemonte_server::db::init_pool;
use pedemonte_server::economia::{ResultadoAcopio, ResultadoPago, ResumenObraResponse};
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::obras::ObraResponse;
use pedemonte_server::productos::{EntradaHistorialPrecio, ProductoResponse};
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

async fn crear_obra_y_producto(app: &Router) -> (ObraResponse, ProductoResponse) {
    let (_, cli_bytes) = send_json(
        app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Juan",
            "apellido": "Acopio",
            "es_persona_juridica": false,
            "dni_cuit": "20444555",
            "telefono": "3415009999"
        })),
    )
    .await;
    let cli: ClienteResumen = parse_json(&cli_bytes);

    let (_, obra_bytes) = send_json(
        app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({
            "nombre": "Casa Acopio",
            "direccion": "Belgrano 100"
        })),
    )
    .await;
    let obra: ObraResponse = parse_json(&obra_bytes);

    let (_, prod_bytes) = send_json(
        app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "CEM01",
            "descripcion": "CEMENTO 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 826_446,
            "precio_con_iva_cts": 1_000_000
        })),
    )
    .await;
    let prod: ProductoResponse = parse_json(&prod_bytes);

    (obra, prod)
}

#[tokio::test]
async fn tc_004_007_008_017_acopio_inmutable_saldo_negativo_pago_y_propagacion() {
    let db = TempDb::new("tc004_007_008_017");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (obra, prod) = crear_obra_y_producto(&app).await;

    // TC-008: registrar pago con medio de pago y recibo
    let (status, pago_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/pagos", obra.id),
        Some(json!({
            "monto_total_cts": 1_500_000,
            "fecha_pago": "2026-05-01T10:00:00Z",
            "medio_pago": "TRANSFERENCIA",
            "numero_recibo": "REC-001",
            "equipo": "PC-CAJA-1"
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let res_pago: ResultadoPago = parse_json(&pago_bytes);
    assert_eq!(res_pago.pago.medio_pago, MedioPago::Transferencia);
    assert_eq!(res_pago.pago.numero_recibo.as_deref(), Some("REC-001"));
    assert_eq!(res_pago.saldo_acopios_cts, 1_500_000);

    // TC-007: acopio mayor al saldo disponible ($20.000 vs $15.000) deja saldo negativo con advertencia
    let (status, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-05-02T10:00:00Z",
            "equipo": "PC-CAJA-1",
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 2_000,
                "actualizar_catalogo": false
            }]
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let res_ac: ResultadoAcopio = parse_json(&ac_bytes);
    assert_eq!(res_ac.saldo_acopios_cts, -500_000);
    assert!(res_ac.advertencia_saldo_negativo.is_some());

    // TC-004: cambiar el catálogo después no altera el acopio previo
    let _ = send_json(
        &app,
        Method::PUT,
        &format!("/productos/{}", prod.id),
        Some(json!({
            "codigo": "CEM01",
            "descripcion": "CEMENTO 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 1_239_669,
            "precio_con_iva_cts": 1_500_000
        })),
    )
    .await;

    let (_, res_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let resumen: ResumenObraResponse = parse_json(&res_bytes);
    assert_eq!(resumen.acopios[0].precio_apl_con_iva_cts, 1_000_000);
    assert_eq!(resumen.saldo_acopios_cts, -500_000);
    assert_eq!(resumen.saldo_entregas_directas_cts, 0);

    // TC-017: propagación opcional al catálogo con origen ACOPIO
    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-06-01T10:00:00Z",
            "equipo": "PC-CAJA-2",
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 1_000,
                "precio_especial_sin_iva_cts": 1_322_314,
                "precio_especial_con_iva_cts": 1_600_000,
                "actualizar_catalogo": true
            }]
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);

    let (_, hist_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/productos/{}/historial", prod.id),
        None,
    )
    .await;
    let hist: Vec<EntradaHistorialPrecio> = parse_json(&hist_bytes);
    assert_eq!(hist[0].origen, OrigenPrecio::Acopio);
    assert_eq!(hist[0].precio_con_iva_cts, 1_600_000);

    pool.close().await;
}

#[tokio::test]
async fn tc_006_fifo_tramos_en_dos_fechas_en_base_de_datos() {
    let db = TempDb::new("tc006_db");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (obra, prod) = crear_obra_y_producto(&app).await;

    // Ajustar historial de precios con fechas controladas para probar 2 tramos exactos
    sqlx::query("DELETE FROM historial_precios WHERE producto_id = ?1")
        .bind(prod.id)
        .execute(&pool)
        .await
        .expect("limpiar historial");
    sqlx::query(
        "INSERT INTO historial_precios (producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen)
         VALUES (?1, 826446, 1000000, '2026-05-01T00:00:00Z', 'ALTA'),
                (?1, 1033058, 1250000, '2026-06-01T00:00:00Z', 'EDICION')",
    )
    .bind(prod.id)
    .execute(&pool)
    .await
    .expect("insertar precios históricos");

    let _ = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/pagos", obra.id),
        Some(json!({
            "monto_total_cts": 10_000_000,
            "fecha_pago": "2026-05-01T10:00:00Z",
            "medio_pago": "EFECTIVO",
            "equipo": "PC-1"
        })),
    )
    .await;
    let _ = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/pagos", obra.id),
        Some(json!({
            "monto_total_cts": 5_000_000,
            "fecha_pago": "2026-06-01T10:00:00Z",
            "medio_pago": "EFECTIVO",
            "equipo": "PC-1"
        })),
    )
    .await;

    let (status, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-06-15T10:00:00Z",
            "equipo": "PC-1",
            "aplicar_fifo": true,
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 12_000
            }]
        })),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED);
    let res: ResultadoAcopio = parse_json(&ac_bytes);
    assert_eq!(res.imputaciones_fifo.len(), 2);
    assert_eq!(res.imputaciones_fifo[0].monto_imputado_cts, 10_000_000);
    assert_eq!(res.imputaciones_fifo[0].nuevo_remanente_cts, 0);
    assert_eq!(res.imputaciones_fifo[1].monto_imputado_cts, 2_500_000);
    assert_eq!(res.imputaciones_fifo[1].nuevo_remanente_cts, 2_500_000);

    let (_, resumen_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let resumen: ResumenObraResponse = parse_json(&resumen_bytes);
    assert_eq!(resumen.pagos[0].monto_remanente_cts, 0);
    assert_eq!(resumen.pagos[1].monto_remanente_cts, 2_500_000);

    pool.close().await;
}

#[tokio::test]
async fn tc_011_rollback_atomico_ante_fallo_en_segundo_item() {
    let db = TempDb::new("tc011_rollback");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (obra, prod) = crear_obra_y_producto(&app).await;

    let (status, _) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-06-15T10:00:00Z",
            "equipo": "PC-1",
            "pago_asociado": {
                "monto_total_cts": 500_000,
                "fecha_pago": "2026-06-15T10:00:00Z",
                "medio_pago": "EFECTIVO",
                "equipo": "PC-1"
            },
            "items": [
                {
                    "producto_id": prod.id,
                    "cantidad_m": 1_000,
                    "precio_especial_sin_iva_cts": 900_000,
                    "precio_especial_con_iva_cts": 1_089_000,
                    "actualizar_catalogo": true
                },
                {
                    "producto_id": 999999,
                    "cantidad_m": 1_000
                }
            ]
        })),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    // Verificar que ninguna tabla quedó modificada parcialmente
    let (_, resumen_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let resumen: ResumenObraResponse = parse_json(&resumen_bytes);
    assert!(resumen.acopios.is_empty());
    assert!(resumen.pagos.is_empty());
    assert!(resumen.movimientos.is_empty());

    let (_, prod_bytes) =
        send_json(&app, Method::GET, &format!("/productos/{}", prod.id), None).await;
    let prod_actual: ProductoResponse = parse_json(&prod_bytes);
    assert_eq!(prod_actual.precio_con_iva_cts, 1_000_000);

    pool.close().await;
}
