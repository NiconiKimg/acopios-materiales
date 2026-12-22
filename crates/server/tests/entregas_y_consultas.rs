use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use http_body_util::BodyExt;
use pedemonte_domain::OrigenEntregaDirecta;
use pedemonte_server::clientes::ClienteResumen;
use pedemonte_server::db::init_pool;
use pedemonte_server::economia::{ResultadoAcopio, ResumenObraResponse};
use pedemonte_server::entregas::{
    DetalleCompletoEntregaResponse, EntregaListaItem, MovimientoListaItem, PaginaRespuesta,
    ResultadoEntrega,
};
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

async fn crear_escenario_base(
    app: &Router,
    dni: &str,
    codigo_prod: &str,
    precio_sin_iva: i64,
    precio_con_iva: i64,
) -> (ClienteResumen, ObraResponse, ProductoResponse) {
    let (status_c, cli_bytes) = send_json(
        app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "María",
            "apellido": "Obra",
            "es_persona_juridica": false,
            "dni_cuit": dni,
            "telefono": "3415001122"
        })),
    )
    .await;
    assert_eq!(status_c, StatusCode::CREATED);
    let cli: ClienteResumen = parse_json(&cli_bytes);

    let (status_o, obra_bytes) = send_json(
        app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({
            "nombre": "Casa Central",
            "direccion": "San Martín 450"
        })),
    )
    .await;
    assert_eq!(status_o, StatusCode::CREATED);
    let obra: ObraResponse = parse_json(&obra_bytes);

    let (status_p, prod_bytes) = send_json(
        app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": codigo_prod,
            "descripcion": "CEMENTO PORTLAND 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": precio_sin_iva,
            "precio_con_iva_cts": precio_con_iva
        })),
    )
    .await;
    assert_eq!(status_p, StatusCode::CREATED);
    let prod: ProductoResponse = parse_json(&prod_bytes);

    (cli, obra, prod)
}

#[tokio::test]
async fn tc_009_entrega_parcial_y_total_cierra_acopio() {
    let db = TempDb::new("pedemonte_tc009");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));
    let (_, obra, prod) = crear_escenario_base(&app, "20111222", "CEM1", 826_446, 1_000_000).await;

    let (st_ac, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-07-01",
            "pago_asociado": {
                "monto_total_cts": 10_000_000,
                "fecha_pago": "2026-07-01",
                "medio_pago": "EFECTIVO"
            },
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 10_000
            }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);
    let acopio: ResultadoAcopio = parse_json(&ac_bytes);
    let acopio_id = acopio.acopios[0].id;

    // Retiro parcial: disponible - 1 milésima
    let (st_e1, e1_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-10",
            "retirador_nombre": "Maestro Pepito",
            "retirador_dni": "23009323",
            "equipo": "PC-MOSTRADOR-1",
            "items": [{
                "acopio_id": acopio_id,
                "cantidad_m": 9_999
            }]
        })),
    )
    .await;
    assert_eq!(st_e1, StatusCode::CREATED);
    let e1: ResultadoEntrega = parse_json(&e1_bytes);
    assert_eq!(e1.entrega.retirador_nombre, "Maestro Pepito");
    assert_eq!(e1.entrega.retirador_dni, "23009323");
    assert_eq!(e1.detalles.len(), 1);
    assert_eq!(e1.detalles[0].cantidad_m, 9_999);
    assert!(e1.entregas_directas.is_empty());
    assert!(e1.advertencias.is_empty());

    let (_, res1_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let res1: ResumenObraResponse = parse_json(&res1_bytes);
    assert_eq!(res1.acopios[0].estado, "VIGENTE");
    assert_eq!(res1.acopios[0].cantidad_pendiente_m, 1);

    // Retiro exacto del remanente: cierra el acopio
    let (st_e2, e2_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-12",
            "retirador_nombre": "Maestro Pepito",
            "retirador_dni": "23009323",
            "items": [{
                "acopio_id": acopio_id,
                "cantidad_m": 1
            }]
        })),
    )
    .await;
    assert_eq!(st_e2, StatusCode::CREATED);
    let e2: ResultadoEntrega = parse_json(&e2_bytes);
    assert_eq!(e2.detalles[0].cantidad_m, 1);
    assert_eq!(e2.saldo_acopios_cts, 0);
    assert_eq!(e2.saldo_entregas_directas_cts, 0);

    let (_, res2_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let res2: ResumenObraResponse = parse_json(&res2_bytes);
    assert_eq!(res2.acopios[0].estado, "COMPLETADO");
    assert_eq!(res2.acopios[0].cantidad_pendiente_m, 0);

    // Retiro sobre acopio completado debe devolver 409 Conflict
    let (st_e3, _) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-13",
            "retirador_nombre": "Juan",
            "retirador_dni": "11222333",
            "items": [{
                "acopio_id": acopio_id,
                "cantidad_m": 1_000
            }]
        })),
    )
    .await;
    assert_eq!(st_e3, StatusCode::CONFLICT);
}

#[tokio::test]
async fn tc_010_excedente_y_sin_acopio_en_cuentas_separadas() {
    let db = TempDb::new("pedemonte_tc010");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));
    let (_, obra, prod) = crear_escenario_base(&app, "20333444", "CEM2", 826_446, 1_000_000).await;

    // Producto comodín ($0,01) para verificar validación de precio manual en entregas directas
    let (st_com, com_bytes) = send_json(
        &app,
        Method::POST,
        "/productos",
        Some(json!({
            "codigo": "COM01",
            "descripcion": "ARENA A GRANEL",
            "precio_sin_iva_cts": 1,
            "precio_con_iva_cts": 1
        })),
    )
    .await;
    assert_eq!(st_com, StatusCode::CREATED);
    let comodin: ProductoResponse = parse_json(&com_bytes);

    let (st_ac, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-07-01",
            "pago_asociado": {
                "monto_total_cts": 10_000_000,
                "fecha_pago": "2026-07-01",
                "medio_pago": "TRANSFERENCIA"
            },
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 5_000
            }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);
    let acopio: ResultadoAcopio = parse_json(&ac_bytes);
    let acopio_id = acopio.acopios[0].id;
    assert_eq!(acopio.saldo_acopios_cts, 5_000_000);

    // Subir precio de catálogo a $12.000 c/IVA; el excedente toma catálogo actual
    let (st_upd, _) = send_json(
        &app,
        Method::PUT,
        &format!("/productos/{}", prod.id),
        Some(json!({
            "codigo": "CEM2",
            "descripcion": "CEMENTO PORTLAND 50 KG",
            "categoria": "CEMENTOS",
            "precio_sin_iva_cts": 991_736,
            "precio_con_iva_cts": 1_200_000,
            "activo": true
        })),
    )
    .await;
    assert_eq!(st_upd, StatusCode::OK);

    // Retiro de disponible + 1 milésima (5_001 m)
    let (st_e1, e1_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-15",
            "retirador_nombre": "Carlos",
            "retirador_dni": "30111222",
            "items": [
                {
                    "acopio_id": acopio_id,
                    "cantidad_m": 5_001
                },
                {
                    "producto_id": prod.id,
                    "cantidad_m": 2_000,
                    "usar_saldo_a_cuenta": false
                }
            ]
        })),
    )
    .await;
    assert_eq!(st_e1, StatusCode::CREATED);
    let e1: ResultadoEntrega = parse_json(&e1_bytes);
    assert_eq!(e1.detalles.len(), 1);
    assert_eq!(e1.detalles[0].cantidad_m, 5_000);
    assert_eq!(e1.detalles[0].precio_apl_con_iva_cts, 1_000_000);

    assert_eq!(e1.entregas_directas.len(), 2);
    assert_eq!(
        e1.entregas_directas[0].origen,
        OrigenEntregaDirecta::Excedente
    );
    assert_eq!(e1.entregas_directas[0].acopio_origen_id, Some(acopio_id));
    assert_eq!(e1.entregas_directas[0].cantidad_m, 1);
    assert_eq!(e1.entregas_directas[0].precio_apl_con_iva_cts, 1_200_000);

    assert_eq!(
        e1.entregas_directas[1].origen,
        OrigenEntregaDirecta::SinAcopio
    );
    assert_eq!(e1.entregas_directas[1].acopio_origen_id, None);
    assert_eq!(e1.entregas_directas[1].cantidad_m, 2_000);
    assert_eq!(e1.entregas_directas[1].subtotal_con_iva_cts, 2_400_000);

    assert_eq!(e1.advertencias.len(), 1);
    assert_eq!(e1.saldo_acopios_cts, 5_000_000);
    assert_eq!(e1.saldo_entregas_directas_cts, 2_401_200);

    // No se creó ningún acopio ficticio
    let (_, res_bytes) = send_json(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen", obra.id),
        None,
    )
    .await;
    let res: ResumenObraResponse = parse_json(&res_bytes);
    assert_eq!(res.acopios.len(), 1);
    assert_eq!(res.acopios[0].estado, "COMPLETADO");

    // Producto comodín sin precio manual en entrega directa debe devolver 400
    let (st_bad, _) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-16",
            "retirador_nombre": "Carlos",
            "retirador_dni": "30111222",
            "items": [{
                "producto_id": comodin.id,
                "cantidad_m": 1_000
            }]
        })),
    )
    .await;
    assert_eq!(st_bad, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn tc_012_tres_entregas_concurrentes_sobre_mismo_acopio() {
    let db = TempDb::new("pedemonte_tc012");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (_, obra, prod) = crear_escenario_base(&app, "20555666", "CEM3", 826_446, 1_000_000).await;

    let (st_ac, ac_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra.id),
        Some(json!({
            "fecha": "2026-07-01",
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 10_000
            }]
        })),
    )
    .await;
    assert_eq!(st_ac, StatusCode::CREATED);
    let acopio_id = parse_json::<ResultadoAcopio>(&ac_bytes).acopios[0].id;

    let uri = format!("/obras/{}/entregas", obra.id);
    let make_req = |nombre: &str| {
        send_json(
            &app,
            Method::POST,
            &uri,
            Some(json!({
                "fecha_entrega": "2026-07-15",
                "retirador_nombre": nombre,
                "retirador_dni": "30000111",
                "items": [{
                    "acopio_id": acopio_id,
                    "cantidad_m": 6_000
                }]
            })),
        )
    };

    let (r1, r2, r3) = tokio::join!(make_req("PC1"), make_req("PC2"), make_req("PC3"));
    let statuses = [r1.0, r2.0, r3.0];
    let created = statuses
        .iter()
        .filter(|s| **s == StatusCode::CREATED)
        .count();
    let conflicts = statuses
        .iter()
        .filter(|s| **s == StatusCode::CONFLICT)
        .count();
    assert_eq!(created, 2, "estados obtenidos: {statuses:?}");
    assert_eq!(conflicts, 1, "estados obtenidos: {statuses:?}");

    let (entregada_m, estado): (i64, String) =
        sqlx::query_as("SELECT cantidad_entregada_m, estado FROM acopios WHERE id = ?1")
            .bind(acopio_id)
            .fetch_one(&pool)
            .await
            .expect("consulta acopio");
    assert_eq!(entregada_m, 10_000);
    assert_eq!(estado, "COMPLETADO");

    let suma_detalles: i64 =
        sqlx::query_scalar("SELECT SUM(cantidad_m) FROM detalles_entrega WHERE acopio_id = ?1")
            .bind(acopio_id)
            .fetch_one(&pool)
            .await
            .expect("suma detalles");
    assert_eq!(suma_detalles, 10_000);

    let suma_excedentes: i64 = sqlx::query_scalar(
        "SELECT SUM(cantidad_m) FROM entregas_directas WHERE acopio_origen_id = ?1 AND origen = 'EXCEDENTE'",
    )
    .bind(acopio_id)
    .fetch_one(&pool)
    .await
    .expect("suma excedentes");
    assert_eq!(suma_excedentes, 2_000);
}

#[tokio::test]
async fn tc_013_consultas_movimientos_y_entregas_con_filtros_y_paginacion() {
    let db = TempDb::new("pedemonte_tc013");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));
    let (_, obra1, prod1) =
        crear_escenario_base(&app, "20777888", "CEM4", 826_446, 1_000_000).await;
    let (_, obra2, _) = crear_escenario_base(&app, "20999000", "HIER1", 500_000, 605_000).await;

    for (obra_id, fecha, retirador) in [
        (obra1.id, "2026-07-01", "Lucía Pérez"),
        (obra1.id, "2026-07-05", "Lucía Pérez"),
        (obra1.id, "2026-07-10", "Martín Gómez"),
        (obra1.id, "2026-07-15", "Lucía Pérez"),
        (obra2.id, "2026-07-12", "Lucía Pérez"),
    ] {
        let (st, _) = send_json(
            &app,
            Method::POST,
            &format!("/obras/{obra_id}/entregas"),
            Some(json!({
                "fecha_entrega": fecha,
                "retirador_nombre": retirador,
                "retirador_dni": "32000999",
                "items": [{
                    "producto_id": prod1.id,
                    "cantidad_m": 1_000
                }]
            })),
        )
        .await;
        assert_eq!(st, StatusCode::CREATED);
    }

    // Página 1 y 2 filtradas por texto, obra y rango de fechas en /entregas
    let (st_p1, p1_bytes) = send_json(
        &app,
        Method::GET,
        &format!(
            "/entregas?obra_id={}&q=Luc%C3%ADa&fecha_desde=2026-07-01&fecha_hasta=2026-07-31&page=1&page_size=2",
            obra1.id
        ),
        None,
    )
    .await;
    assert_eq!(st_p1, StatusCode::OK);
    let p1: PaginaRespuesta<EntregaListaItem> = parse_json(&p1_bytes);
    assert_eq!(p1.total, 3);
    assert_eq!(p1.items.len(), 2);
    assert_eq!(p1.items[0].fecha_entrega, "2026-07-15");
    assert_eq!(p1.items[1].fecha_entrega, "2026-07-05");

    let (st_p2, p2_bytes) = send_json(
        &app,
        Method::GET,
        &format!(
            "/entregas?obra_id={}&q=Luc%C3%ADa&fecha_desde=2026-07-01&fecha_hasta=2026-07-31&page=2&page_size=2",
            obra1.id
        ),
        None,
    )
    .await;
    assert_eq!(st_p2, StatusCode::OK);
    let p2: PaginaRespuesta<EntregaListaItem> = parse_json(&p2_bytes);
    assert_eq!(p2.total, 3);
    assert_eq!(p2.items.len(), 1);
    assert_eq!(p2.items[0].fecha_entrega, "2026-07-01");

    // Detalle completo de una entrega
    let entrega_id = p1.items[0].id;
    let (st_det, det_bytes) =
        send_json(&app, Method::GET, &format!("/entregas/{entrega_id}"), None).await;
    assert_eq!(st_det, StatusCode::OK);
    let det: DetalleCompletoEntregaResponse = parse_json(&det_bytes);
    assert_eq!(det.entrega.id, entrega_id);
    assert_eq!(det.entregas_directas.len(), 1);

    // Filtros combinados en /movimientos
    let (st_mov, mov_bytes) = send_json(
        &app,
        Method::GET,
        &format!(
            "/movimientos?obra_id={}&tipo=ENTREGA_DIRECTA&q=CEMENTO&fecha_desde=2026-07-05&fecha_hasta=2026-07-15&page=1&page_size=2",
            obra1.id
        ),
        None,
    )
    .await;
    assert_eq!(st_mov, StatusCode::OK);
    let movs: PaginaRespuesta<MovimientoListaItem> = parse_json(&mov_bytes);
    assert_eq!(movs.total, 3);
    assert_eq!(movs.items.len(), 2);
    assert_eq!(movs.items[0].movimiento.fecha, "2026-07-15");
    assert_eq!(movs.items[1].movimiento.fecha, "2026-07-10");
}

#[tokio::test]
async fn fifo_entrega_directa_tres_pagos_consume_primero_segundo_y_parte_del_tercero() {
    let db = TempDb::new("pedemonte_fifo_3_pagos");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool.clone()));
    let (_, obra, prod) = crear_escenario_base(&app, "20123456", "CEM5", 826_446, 1_000_000).await;

    // Reemplazamos el historial con 3 tramos de fechas exactas para el escenario FIFO
    sqlx::query("DELETE FROM historial_precios WHERE producto_id = ?1")
        .bind(prod.id)
        .execute(&pool)
        .await
        .expect("limpiar historial");
    for (fecha, sin_iva, con_iva) in [
        ("2026-04-01", 826_446i64, 1_000_000i64),
        ("2026-05-01", 991_736, 1_200_000),
        ("2026-06-01", 1_239_669, 1_500_000),
    ] {
        sqlx::query(
            "INSERT INTO historial_precios (
                 producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
             ) VALUES (?1, ?2, ?3, ?4, 'IMPORTACION')",
        )
        .bind(prod.id)
        .bind(sin_iva)
        .bind(con_iva)
        .bind(fecha)
        .execute(&pool)
        .await
        .expect("insertar precio histórico");
    }
    sqlx::query("UPDATE productos SET precio_sin_iva_cts = 1239669, precio_con_iva_cts = 1500000 WHERE id = ?1")
        .bind(prod.id)
        .execute(&pool)
        .await
        .expect("actualizar catálogo");

    // 3 pagos en 3 fechas distintas: $50.000, $36.000 y $90.000 (total $176.000)
    for (fecha, monto) in [
        ("2026-04-01", 5_000_000i64),
        ("2026-05-01", 3_600_000),
        ("2026-06-01", 9_000_000),
    ] {
        let (st, _) = send_json(
            &app,
            Method::POST,
            &format!("/obras/{}/pagos", obra.id),
            Some(json!({
                "monto_total_cts": monto,
                "fecha_pago": fecha,
                "medio_pago": "EFECTIVO"
            })),
        )
        .await;
        assert_eq!(st, StatusCode::CREATED);
    }

    // Retiro directo de 10 unidades usando saldo a cuenta FIFO:
    // Pago 1 ($50.000 / $10.000 = 5 u), Pago 2 ($36.000 / $12.000 = 3 u), Pago 3 (2 u * $15.000 = $30.000, sobran $60.000)
    let (st_e1, e1_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-06-15",
            "retirador_nombre": "Ana Ruiz",
            "retirador_dni": "29888777",
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 10_000,
                "usar_saldo_a_cuenta": true
            }]
        })),
    )
    .await;
    assert_eq!(st_e1, StatusCode::CREATED);
    let e1: ResultadoEntrega = parse_json(&e1_bytes);
    assert_eq!(e1.imputaciones_fifo.len(), 3);
    assert_eq!(e1.imputaciones_fifo[0].cantidad_cubierta_m, 5_000);
    assert_eq!(e1.imputaciones_fifo[0].nuevo_remanente_cts, 0);
    assert_eq!(e1.imputaciones_fifo[1].cantidad_cubierta_m, 3_000);
    assert_eq!(e1.imputaciones_fifo[1].nuevo_remanente_cts, 0);
    assert_eq!(e1.imputaciones_fifo[2].cantidad_cubierta_m, 2_000);
    assert_eq!(e1.imputaciones_fifo[2].nuevo_remanente_cts, 6_000_000);
    assert!(e1.entregas_directas.is_empty());
    assert_eq!(e1.saldo_acopios_cts, 6_000_000);
    assert_eq!(e1.saldo_entregas_directas_cts, 0);

    // Segundo retiro de 5 unidades: 4 cubiertas por los $60.000 restantes y 1 pasa a entrega directa
    let (st_e2, e2_bytes) = send_json(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-06-20",
            "retirador_nombre": "Ana Ruiz",
            "retirador_dni": "29888777",
            "items": [{
                "producto_id": prod.id,
                "cantidad_m": 5_000,
                "usar_saldo_a_cuenta": true
            }]
        })),
    )
    .await;
    assert_eq!(st_e2, StatusCode::CREATED);
    let e2: ResultadoEntrega = parse_json(&e2_bytes);
    assert_eq!(e2.imputaciones_fifo.len(), 1);
    assert_eq!(e2.imputaciones_fifo[0].cantidad_cubierta_m, 4_000);
    assert_eq!(e2.imputaciones_fifo[0].nuevo_remanente_cts, 0);
    assert_eq!(e2.entregas_directas.len(), 1);
    assert_eq!(e2.entregas_directas[0].cantidad_m, 1_000);
    assert_eq!(
        e2.entregas_directas[0].origen,
        OrigenEntregaDirecta::SinAcopio
    );
    assert_eq!(e2.entregas_directas[0].subtotal_con_iva_cts, 1_500_000);
    assert_eq!(e2.saldo_acopios_cts, 0);
    assert_eq!(e2.saldo_entregas_directas_cts, 1_500_000);
}
