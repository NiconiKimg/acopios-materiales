use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_domain::AccionCorreccion;
use pedemonte_server::clientes::ClienteResumen;
use pedemonte_server::correcciones::{
    RegistroCorreccionResponse, ResultadoCambio, ResultadoCorreccion, ResultadoDevolucion,
};
use pedemonte_server::db::init_pool;
use pedemonte_server::economia::{ResultadoAcopio, ResumenObraResponse};
use pedemonte_server::entregas::{PaginaRespuesta, ResultadoEntrega};
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::obras::ObraResponse;
use pedemonte_server::productos::ProductoResponse;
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

async fn crear_base(app: &Router, dni: &str) -> (ObraResponse, ProductoResponse, ProductoResponse) {
    let (st_c, cli_bytes) = send_json(
        app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Pedro",
            "apellido": "Corrección",
            "es_persona_juridica": false,
            "dni_cuit": dni,
            "telefono": "3415003344"
        })),
    )
    .await;
    assert_eq!(st_c, StatusCode::CREATED);
    let cli: ClienteResumen = parse_json(&cli_bytes);

    let (st_o, obra_bytes) = send_json(
        app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({
            "nombre": "Obra Norte",
            "direccion": "Mitre 880"
        })),
    )
    .await;
    assert_eq!(st_o, StatusCode::CREATED);
    let obra: ObraResponse = parse_json(&obra_bytes);

    let (st_p1, p1_bytes) = send_json(
        app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "CEM10",
            "descripcion": "CEMENTO 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 826_446,
            "precio_con_iva_cts": 1_000_000
        })),
    )
    .await;
    assert_eq!(st_p1, StatusCode::CREATED);
    let prod1: ProductoResponse = parse_json(&p1_bytes);

    let (st_p2, p2_bytes) = send_json(
        app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "LAD10",
            "descripcion": "LADRILLO HUECO 12",
            "categoria": "LADRILLOS",
            "precio_sin_iva_cts": 413_223,
            "precio_con_iva_cts": 500_000
        })),
    )
    .await;
    assert_eq!(st_p2, StatusCode::CREATED);
    let prod2: ProductoResponse = parse_json(&p2_bytes);

    (obra, prod1, prod2)
}

#[tokio::test]
async fn tc_014_edicion_anulacion_y_reversion_con_motivo_obligatorio() {
    let db = TempDb::new("pedemonte_tc014");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (obra, prod1, _) = crear_base(&app, "20111999").await;

    // Acopio de 10 unidades ($100.000) con pago asociado de $100.000
    let (st_ac, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-07-01",
            "aplicar_fifo": true,
            "pago_asociado": {
                "monto_total_cts": 10_000_000,
                "fecha_pago": "2026-07-01",
                "medio_pago": "EFECTIVO",
                "numero_recibo": "R-001"
            },
            "items": [{
                "producto_id": prod1.id,
                "cantidad_m": 10_000
            }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);
    let res_ac: ResultadoAcopio = parse_json(&ac_bytes);
    let acopio_id = res_ac.acopios[0].id;
    let pago_id = res_ac.pago_asociado.as_ref().expect("pago asociado").id;

    // Motivo vacío o con espacios debe ser rechazado con 400
    let (st_sin_motivo, _) = send_json(
        &app,
        Method::PUT,
        &format!("/pagos/{pago_id}"),
        Some(json!({
            "monto_total_cts": 12_000_000,
            "fecha_pago": "2026-07-01",
            "medio_pago": "EFECTIVO",
            "motivo": "   "
        })),
    )
    .await;
    assert_eq!(st_sin_motivo, StatusCode::BAD_REQUEST);

    // Editar pago a $120.000 con motivo válido
    let (st_edit_pago, ep_bytes) = send_json(
        &app,
        Method::PUT,
        &format!("/pagos/{pago_id}"),
        Some(json!({
            "monto_total_cts": 12_000_000,
            "fecha_pago": "2026-07-02",
            "medio_pago": "TRANSFERENCIA",
            "numero_recibo": "R-001-BIS",
            "motivo": "Se corrigió monto transferido",
            "equipo": "PC-1"
        })),
    )
    .await;
    assert_eq!(st_edit_pago, StatusCode::OK);
    let ep: ResultadoCorreccion = parse_json(&ep_bytes);
    assert_eq!(ep.registro_correccion.accion, AccionCorreccion::Edicion);
    assert_eq!(ep.saldo_acopios_cts, 2_000_000);
    assert!(ep.registro_correccion.valor_anterior.contains("10000000"));
    assert!(ep.registro_correccion.valor_nuevo.contains("12000000"));

    // No se puede reducir el pago por debajo de lo ya imputado ($100.000)
    let (st_bajo_imp, _) = send_json(
        &app,
        Method::PUT,
        &format!("/pagos/{pago_id}"),
        Some(json!({
            "monto_total_cts": 9_000_000,
            "fecha_pago": "2026-07-02",
            "medio_pago": "TRANSFERENCIA",
            "motivo": "Intento inválido"
        })),
    )
    .await;
    assert_eq!(st_bajo_imp, StatusCode::CONFLICT);

    // Retirar las 10 unidades del acopio (pasa a COMPLETADO) + 1 directa con saldo a cuenta
    let (st_ent, ent_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-10",
            "retirador_nombre": "Juan Pérez",
            "retirador_dni": "30111222",
            "items": [
                {
                    "acopio_id": acopio_id,
                    "cantidad_m": 10_000
                },
                {
                    "producto_id": prod1.id,
                    "cantidad_m": 1_000,
                    "usar_saldo_a_cuenta": true
                }
            ]
        })),
    )
    .await;
    assert_eq!(st_ent, StatusCode::CREATED);
    let ent: ResultadoEntrega = parse_json(&ent_bytes);
    let entrega_id = ent.entrega.id;
    assert_eq!(ent.saldo_acopios_cts, 1_000_000);

    // Editar cabecera de entrega con motivo obligatorio
    let (st_edit_ent, _) = send_json(
        &app,
        Method::PUT,
        &format!("/entregas/{entrega_id}"),
        Some(json!({
            "fecha_entrega": "2026-07-10",
            "retirador_nombre": "Juan M. Pérez",
            "retirador_dni": "30111222",
            "motivo": "Corrección de apellido"
        })),
    )
    .await;
    assert_eq!(st_edit_ent, StatusCode::OK);

    // No se puede anular un acopio mientras tenga entregas activas
    let (st_bloq, _) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/acopios/{acopio_id}/anular"),
        Some(json!({ "motivo": "Intento con entrega activa" })),
    )
    .await;
    assert_eq!(st_bloq, StatusCode::CONFLICT);

    // Anular entrega: debe reabrir el acopio a VIGENTE, restaurar entregada = 0 y revertir FIFO de la entrega
    let (st_an_ent, an_ent_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/entregas/{entrega_id}/anular"),
        Some(json!({
            "motivo": "Carga duplicada por error",
            "equipo": "PC-2"
        })),
    )
    .await;
    assert_eq!(st_an_ent, StatusCode::OK);
    let an_ent: ResultadoCorreccion = parse_json(&an_ent_bytes);
    assert_eq!(
        an_ent.registro_correccion.accion,
        AccionCorreccion::Anulacion
    );
    assert_eq!(an_ent.saldo_acopios_cts, 2_000_000);

    let (_, res_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let res: ResumenObraResponse = parse_json(&res_bytes);
    assert_eq!(res.acopios[0].estado, "VIGENTE");
    assert_eq!(res.acopios[0].cantidad_entregada_m, 0);
    assert_eq!(res.pagos[0].monto_remanente_cts, 2_000_000);

    // Revertir el acopio ahora que no tiene entregas activas
    let (st_rev_ac, rev_ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/acopios/{acopio_id}/revertir"),
        Some(json!({
            "motivo": "Cliente canceló acopio",
            "equipo": "PC-2"
        })),
    )
    .await;
    assert_eq!(st_rev_ac, StatusCode::OK);
    let rev_ac: ResultadoCorreccion = parse_json(&rev_ac_bytes);
    assert_eq!(
        rev_ac.registro_correccion.accion,
        AccionCorreccion::Reversion
    );
    assert_eq!(rev_ac.saldo_acopios_cts, 12_000_000);

    // Doble reversión debe ser rechazada con 409 Conflict
    let (st_dup, _) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/acopios/{acopio_id}/revertir"),
        Some(json!({ "motivo": "Repetida" })),
    )
    .await;
    assert_eq!(st_dup, StatusCode::CONFLICT);

    // El pago quedó con remanente completo ($120.000) tras revertirse las imputaciones
    let remanente: i64 =
        sqlx::query_scalar("SELECT monto_remanente_cts FROM pagos_aportes WHERE id = ?1")
            .bind(pago_id)
            .fetch_one(&pool)
            .await
            .expect("remanente");
    assert_eq!(remanente, 12_000_000);

    // Revertir el pago deja saldo en 0 y conserva el registro físico
    let (st_rev_p, rev_p_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/pagos/{pago_id}/revertir"),
        Some(json!({ "motivo": "Transferencia rechazada" })),
    )
    .await;
    assert_eq!(st_rev_p, StatusCode::OK);
    let rev_p: ResultadoCorreccion = parse_json(&rev_p_bytes);
    assert_eq!(rev_p.saldo_acopios_cts, 0);

    // Consultar trazabilidad paginada y filtrada
    let (st_corr, corr_bytes) =
        send_json(&app, Method::GET, "/correcciones?page=1&page_size=2", None).await;
    assert_eq!(st_corr, StatusCode::OK);
    let corr: PaginaRespuesta<RegistroCorreccionResponse> = parse_json(&corr_bytes);
    assert_eq!(corr.total, 5);
    assert_eq!(corr.items.len(), 2);

    let (st_filtr, filtr_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/correcciones?entidad=acopios&entidad_id={acopio_id}&accion=REVERSION"),
        None,
    )
    .await;
    assert_eq!(st_filtr, StatusCode::OK);
    let filtr: PaginaRespuesta<RegistroCorreccionResponse> = parse_json(&filtr_bytes);
    assert_eq!(filtr.total, 1);
    assert_eq!(filtr.items[0].motivo, "Cliente canceló acopio");
}

#[tokio::test]
async fn tc_015_devolucion_cambio_al_precio_original_y_ajuste_manual() {
    let db = TempDb::new("pedemonte_tc015");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));
    let (obra, prod1, prod2) = crear_base(&app, "20222888").await;

    // Pago $100.000 y acopio de 10 cementos a $10.000 c/IVA
    let (st_ac, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-06-01",
            "pago_asociado": {
                "monto_total_cts": 10_000_000,
                "fecha_pago": "2026-06-01",
                "medio_pago": "EFECTIVO"
            },
            "items": [{
                "producto_id": prod1.id,
                "cantidad_m": 10_000
            }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);
    let acopio_id = parse_json::<ResultadoAcopio>(&ac_bytes).acopios[0].id;

    // Sube precio de catálogo del cemento a $15.000 c/IVA
    let (st_upd, _) = send_json(
        &app,
        Method::PUT,
        &format!("/productos/{}", prod1.id),
        Some(json!({
            "codigo": "CEM10",
            "descripcion": "CEMENTO 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 1_239_669,
            "precio_con_iva_cts": 1_500_000,
            "activo": true
        })),
    )
    .await;
    assert_eq!(st_upd, StatusCode::OK);

    // Devolución de 2 unidades: debe valorizarse a $10.000 (precio congelado original), NO a $15.000
    let (st_dev, dev_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/acopios/{acopio_id}/devolucion"),
        Some(json!({
            "cantidad_m": 2_000,
            "fecha": "2026-06-15",
            "motivo": "Sobrante de obra"
        })),
    )
    .await;
    assert_eq!(st_dev, StatusCode::OK);
    let dev: ResultadoDevolucion = parse_json(&dev_bytes);
    assert_eq!(dev.valor_devuelto_cts, 2_000_000);
    assert_eq!(dev.nuevo_estado_acopio, "VIGENTE");
    assert_eq!(dev.saldo_acopios_cts, 2_000_000);

    // Cambio de 4 unidades de cemento ($40.000 al precio original) por 8 ladrillos a $5.000 ($40.000)
    let (st_cam, cam_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/acopios/{acopio_id}/cambio"),
        Some(json!({
            "cantidad_devuelta_m": 4_000,
            "producto_reemplazo_id": prod2.id,
            "cantidad_reemplazo_m": 8_000,
            "fecha": "2026-06-20",
            "motivo": "Cambio por ladrillos para tabique"
        })),
    )
    .await;
    assert_eq!(st_cam, StatusCode::CREATED);
    let cam: ResultadoCambio = parse_json(&cam_bytes);
    assert_eq!(cam.valor_devuelto_cts, 4_000_000);
    assert_eq!(cam.valor_nuevo_acopio_cts, 4_000_000);
    assert_eq!(cam.saldo_acopios_cts, 2_000_000);

    // Devolución excesiva debe fallar con 400
    let (st_exc, _) = send_json(
        &app,
        Method::POST,
        &format!("/acopios/{acopio_id}/devolucion"),
        Some(json!({
            "cantidad_m": 5_000,
            "fecha": "2026-06-21",
            "motivo": "Excede disponible"
        })),
    )
    .await;
    assert_eq!(st_exc, StatusCode::BAD_REQUEST);

    // Ajuste manual exige motivo y monto distinto de cero
    let (st_cero, _) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/ajustes", obra.id),
        Some(json!({
            "cuenta": "ACOPIOS",
            "monto_cts": 0,
            "fecha": "2026-06-22",
            "motivo": "Inválido"
        })),
    )
    .await;
    assert_eq!(st_cero, StatusCode::BAD_REQUEST);

    // Ajuste manual en cuenta ACOPIOS (-$5.000) y en ENTREGAS_DIRECTAS (+$3.000)
    let (st_aj1, aj1_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/ajustes", obra.id),
        Some(json!({
            "cuenta": "ACOPIOS",
            "monto_cts": -500_000,
            "fecha": "2026-06-22",
            "motivo": "Redondeo comercial acordado"
        })),
    )
    .await;
    assert_eq!(st_aj1, StatusCode::CREATED);
    let aj1: ResultadoCorreccion = parse_json(&aj1_bytes);
    assert_eq!(aj1.saldo_acopios_cts, 1_500_000);
    assert_eq!(aj1.saldo_entregas_directas_cts, 0);

    let (st_aj2, aj2_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/ajustes", obra.id),
        Some(json!({
            "cuenta": "ENTREGAS_DIRECTAS",
            "monto_cts": 300_000,
            "fecha": "2026-06-22",
            "motivo": "Flete adicional"
        })),
    )
    .await;
    assert_eq!(st_aj2, StatusCode::CREATED);
    let aj2: ResultadoCorreccion = parse_json(&aj2_bytes);
    let aj2_mov_id = aj2.registro_correccion.entidad_id;
    assert_eq!(aj2.saldo_acopios_cts, 1_500_000);
    assert_eq!(aj2.saldo_entregas_directas_cts, 300_000);

    // Revertir el ajuste de entregas directas vuelve la cuenta separada a 0
    let (st_rev_aj, rev_aj_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/operaciones/ajustes/{aj2_mov_id}/revertir"),
        Some(json!({ "motivo": "Flete bonificado" })),
    )
    .await;
    assert_eq!(st_rev_aj, StatusCode::OK);
    let rev_aj: ResultadoCorreccion = parse_json(&rev_aj_bytes);
    assert_eq!(rev_aj.saldo_acopios_cts, 1_500_000);
    assert_eq!(rev_aj.saldo_entregas_directas_cts, 0);
}
