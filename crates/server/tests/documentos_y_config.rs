use std::fs;
use std::io::Cursor;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

use axum::Router;
use axum::body::Body;
use axum::http::{Method, Request, StatusCode, header};
use calamine::{Data, Reader, Xlsx};
use http_body_util::BodyExt;
use pedemonte_server::clientes::ClienteResumen;
use pedemonte_server::configuracion::ConfiguracionNegocio;
use pedemonte_server::db::init_pool;
use pedemonte_server::economia::ResultadoAcopio;
use pedemonte_server::entregas::ResultadoEntrega;
use pedemonte_server::http::{AppState, build_router};
use pedemonte_server::obras::ObraResponse;
use pedemonte_server::pdf_engine::wrap_text;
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

async fn send(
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

#[test]
fn wrap_text_no_desborda_palabras_largas_ni_descripciones() {
    let larga = "A".repeat(120);
    let lines = wrap_text(&larga, 80.0, 8.0);
    assert!(
        lines.len() >= 3,
        "debe cortar la palabra en múltiples líneas"
    );
    assert_eq!(lines.join(""), larga);

    let desc = "CEMENTO PORTLAND COMPUESTO BOLSA 50 KG ALTA RESISTENCIA PARA HORMIGON ARMADO";
    let wrapped = wrap_text(desc, 120.0, 8.0);
    assert!(wrapped.len() >= 2);
}

#[tokio::test]
async fn tc_018_configuracion_cuatro_pdfs_y_exportacion_excel() {
    let db = TempDb::new("pedemonte_tc018");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));

    // Editar datos comerciales y validar rechazo de campo obligatorio vacío
    let (st_bad, _) = send(
        &app,
        Method::PUT,
        "/configuracion",
        Some(json!({
            "nombre_comercial": "   ",
            "direccion": "Calle 1",
            "telefono": "123",
            "cuit": "30-00000000-1",
            "email": "a@b.com",
            "carpeta_backups": "backups",
            "frecuencia_backup": "DIARIA"
        })),
    )
    .await;
    assert_eq!(st_bad, StatusCode::BAD_REQUEST);

    let (st_cfg, cfg_bytes) = send(
        &app,
        Method::PUT,
        "/configuracion",
        Some(json!({
            "nombre_comercial": "Pedemonte Materiales SRL",
            "direccion": "Av. San Martín 1050",
            "telefono": "+54 341 271 5050",
            "cuit": "30-71655456-9",
            "email": "ventas@pedemonte.test",
            "carpeta_backups": "backups",
            "frecuencia_backup": "DIARIA"
        })),
    )
    .await;
    assert_eq!(st_cfg, StatusCode::OK);
    let cfg: ConfiguracionNegocio = parse_json(&cfg_bytes);
    assert_eq!(cfg.nombre_comercial, "Pedemonte Materiales SRL");

    // Crear cliente con 2 obras, producto, acopio, pago y entrega
    let (_, cli_bytes) = send(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Carola",
            "apellido": "Pedemonte",
            "es_persona_juridica": false,
            "dni_cuit": "2747777094",
            "telefono": "3416660597"
        })),
    )
    .await;
    let cli: ClienteResumen = parse_json(&cli_bytes);

    let (_, o1_bytes) = send(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({ "nombre": "Casa Funes", "direccion": "Eva Perón 5500" })),
    )
    .await;
    let obra1: ObraResponse = parse_json(&o1_bytes);

    let (_, o2_bytes) = send(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({ "nombre": "Galpón Sur", "direccion": "Ruta 11 km 5" })),
    )
    .await;
    let obra2: ObraResponse = parse_json(&o2_bytes);

    let (_, p_bytes) = send(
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
    let prod: ProductoResponse = parse_json(&p_bytes);

    let (_, ac_bytes) = send(
        &app,
        Method::POST,
        &format!("/obras/{}/acopios", obra1.id),
        Some(json!({
            "fecha": "2026-07-01",
            "pago_asociado": {
                "monto_total_cts": 5_000_000,
                "fecha_pago": "2026-07-01",
                "medio_pago": "TRANSFERENCIA",
                "numero_recibo": "R-100"
            },
            "items": [{ "producto_id": prod.id, "cantidad_m": 6_000 }]
        })),
    )
    .await;
    let res_ac: ResultadoAcopio = parse_json(&ac_bytes);
    let acopio_id = res_ac.acopios[0].id;
    let pago_id = res_ac.pago_asociado.as_ref().expect("pago").id;

    let (_, ent_bytes) = send(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra1.id),
        Some(json!({
            "fecha_entrega": "2026-07-15",
            "retirador_nombre": "Maestro Pepito",
            "retirador_dni": "23009323",
            "items": [{ "acopio_id": acopio_id, "cantidad_m": 6_000 }]
        })),
    )
    .await;
    let entrega_id = parse_json::<ResultadoEntrega>(&ent_bytes).entrega.id;

    // 1. Remito de entrega PDF: sin precios ni '$', con 3 firmas y datos comerciales actualizados
    let (st_rem, rem_bytes) = send(
        &app,
        Method::GET,
        &format!("/entregas/{entrega_id}/pdf"),
        None,
    )
    .await;
    assert_eq!(st_rem, StatusCode::OK);
    let rem_text = String::from_utf8_lossy(&rem_bytes);
    assert!(rem_text.starts_with("%PDF-1.4"));
    assert!(rem_text.trim_end().ends_with("%%EOF"));
    assert!(rem_text.contains("Pedemonte Materiales SRL"));
    assert!(rem_text.contains("REMITO DE ENTREGA"));
    assert!(rem_text.contains("Firma Emisor"));
    assert!(rem_text.contains("Sello"));
    assert!(rem_text.contains("Receptor"));
    assert!(rem_text.contains("CEMENTO MEDIA BOLSA"));
    assert!(
        !rem_text.contains('$'),
        "El remito de entrega no debe incluir precios ni signo $"
    );

    // 2. Resumen de obra PDF
    let (st_res, res_bytes) = send(
        &app,
        Method::GET,
        &format!("/obras/{}/resumen/pdf", obra1.id),
        None,
    )
    .await;
    assert_eq!(st_res, StatusCode::OK);
    let res_text = String::from_utf8_lossy(&res_bytes);
    assert!(res_text.contains("ESTADO DE CUENTA"));
    assert!(res_text.contains("SALDO DE ACOPIOS"));
    assert!(res_text.contains("ENTREGAS DIRECTAS"));

    // 3. Comprobante de acopio PDF
    let (st_ac_pdf, ac_pdf_bytes) = send(
        &app,
        Method::GET,
        &format!("/acopios/{acopio_id}/pdf"),
        None,
    )
    .await;
    assert_eq!(st_ac_pdf, StatusCode::OK);
    assert!(String::from_utf8_lossy(&ac_pdf_bytes).contains("COMPROBANTE DE ACOPIO"));

    // 4. Recibo de pago PDF
    let (st_p_pdf, p_pdf_bytes) =
        send(&app, Method::GET, &format!("/pagos/{pago_id}/pdf"), None).await;
    assert_eq!(st_p_pdf, StatusCode::OK);
    let p_pdf_text = String::from_utf8_lossy(&p_pdf_bytes);
    assert!(p_pdf_text.contains("RECIBO DE PAGO"));
    assert!(p_pdf_text.contains("R-100"));

    // 5. Exportación Excel por cliente validada con calamine (3 hojas, 2 obras)
    let (st_xlsx, xlsx_bytes) = send(
        &app,
        Method::GET,
        &format!("/clientes/{}/exportar-excel", cli.id),
        None,
    )
    .await;
    assert_eq!(st_xlsx, StatusCode::OK);
    let mut wb: Xlsx<_> = Xlsx::new(Cursor::new(xlsx_bytes)).expect("archivo xlsx válido generado");
    assert_eq!(wb.sheet_names(), vec!["Resumen", "Acopios", "Movimientos"]);
    let resumen = wb.worksheet_range("Resumen").expect("hoja Resumen");
    assert_eq!(resumen.get((8, 0)), Some(&Data::String(obra1.nombre)));
    assert_eq!(resumen.get((9, 0)), Some(&Data::String(obra2.nombre)));
}

#[tokio::test]
async fn pdf_remito_multipagina_con_descripciones_largas() {
    let db = TempDb::new("pedemonte_pdf_stress");
    let pool = init_pool(&db.url()).await.expect("pool");
    let app = build_router(AppState::new(pool));

    let (_, cli_bytes) = send(
        &app,
        Method::POST,
        "/clientes",
        Some(json!({
            "nombre_razon_social": "Constructora Largo SA",
            "apellido": null,
            "es_persona_juridica": true,
            "dni_cuit": "30777888999",
            "telefono": "3415007777"
        })),
    )
    .await;
    let cli: ClienteResumen = parse_json(&cli_bytes);

    let (_, o_bytes) = send(
        &app,
        Method::POST,
        &format!("/clientes/{}/obras", cli.id),
        Some(json!({ "nombre": "Torre Norte", "direccion": "Bv. Oroño 2400" })),
    )
    .await;
    let obra: ObraResponse = parse_json(&o_bytes);

    let mut items = Vec::new();
    for i in 0..48 {
        let (_, p_bytes) = send(
            &app,
            Method::POST,
            "/productos",
            Some(json!({
                "codigo": format!("STR{i:03}"),
                "descripcion": format!("MATERIAL DE PRUEBA #{i:03} CON DESCRIPCION EXTENSA PARA VERIFICAR SALTO DE LINEA AUTOMATICO Y PAGINACION SIN DESBORDES EN A4"),
                "precio_sin_iva_cts": 10_000,
                "precio_con_iva_cts": 12_100
            })),
        )
        .await;
        let prod: ProductoResponse = parse_json(&p_bytes);
        items.push(json!({ "producto_id": prod.id, "cantidad_m": 1_000 }));
    }

    let (st_ent, ent_bytes) = send(
        &app,
        Method::POST,
        &format!("/obras/{}/entregas", obra.id),
        Some(json!({
            "fecha_entrega": "2026-07-20",
            "retirador_nombre": "Encargado de Obra",
            "retirador_dni": "28111222",
            "items": items
        })),
    )
    .await;
    assert_eq!(st_ent, StatusCode::CREATED);
    let entrega_id = parse_json::<ResultadoEntrega>(&ent_bytes).entrega.id;

    let (st_pdf, pdf_bytes) = send(
        &app,
        Method::GET,
        &format!("/entregas/{entrega_id}/pdf"),
        None,
    )
    .await;
    assert_eq!(st_pdf, StatusCode::OK);
    let pdf_text = String::from_utf8_lossy(&pdf_bytes);
    assert!(pdf_text.starts_with("%PDF-1.4"));
    assert!(pdf_text.trim_end().ends_with("%%EOF"));
    assert!(
        pdf_text.contains("gina 2 de"),
        "48 ítems con descripciones largas deben paginarse en al menos 2 páginas"
    );
    assert!(!pdf_text.contains('$'));
}
