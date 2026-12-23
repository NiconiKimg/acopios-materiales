use axum::extract::{Path, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};
use pedemonte_domain::{Cents, DomainError, MilliQty};
use rust_xlsxwriter::{Color, Format, Workbook};
use sqlx::FromRow;

use crate::configuracion::{ConfiguracionNegocio, obtener_configuracion_pool};
use crate::economia::calcular_saldos_obra_pool;
use crate::error::ApiError;
use crate::http::AppState;
use crate::pdf_engine::{PdfBuilder, PdfHeaderData, TableColumn, TextAlign};

#[derive(FromRow)]
struct EntregaPdfHeader {
    id: i64,
    fecha_entrega: String,
    retirador_nombre: String,
    retirador_dni: String,
    estado: String,
    observaciones: Option<String>,
    obra_nombre: String,
    obra_direccion: String,
    cliente_nombre: String,
    cliente_dni: String,
    cliente_telefono: String,
}

#[derive(FromRow)]
struct ItemRemitoRow {
    codigo: String,
    descripcion: String,
    cantidad_m: i64,
    origen_etiqueta: String,
}

#[derive(FromRow)]
struct ObraPdfHeader {
    nombre: String,
    direccion: String,
    estado: String,
    cliente_nombre: String,
    cliente_dni: String,
    cliente_telefono: String,
}

#[derive(FromRow)]
struct AcopioPdfRow {
    id: i64,
    obra_nombre: String,
    obra_direccion: String,
    cliente_nombre: String,
    cliente_dni: String,
    producto_codigo: String,
    producto_descripcion: String,
    cantidad_comprometida_m: i64,
    cantidad_entregada_m: i64,
    precio_ref_sin_iva_cts: i64,
    descuento_bps: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    fecha: String,
    estado: String,
    observaciones: Option<String>,
}

#[derive(FromRow)]
struct PagoPdfRow {
    id: i64,
    obra_nombre: String,
    obra_direccion: String,
    cliente_nombre: String,
    cliente_dni: String,
    monto_total_cts: i64,
    monto_remanente_cts: i64,
    fecha_pago: String,
    medio_pago: String,
    numero_recibo: Option<String>,
    estado: String,
    observaciones: Option<String>,
}

#[derive(FromRow)]
struct MovimientoPdfRow {
    fecha: String,
    tipo: String,
    detalle: String,
    monto_cts: Option<i64>,
    estado: String,
}

#[derive(FromRow)]
struct ClienteExportRow {
    nombre: String,
    dni_cuit: String,
    telefono: String,
    activo: i64,
}

#[derive(FromRow)]
struct ObraExportRow {
    id: i64,
    nombre: String,
    direccion: String,
    estado: String,
}

#[derive(FromRow)]
struct AcopioExportRow {
    obra_nombre: String,
    fecha: String,
    codigo: String,
    descripcion: String,
    cantidad_comprometida_m: i64,
    cantidad_entregada_m: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    estado: String,
}

#[derive(FromRow)]
struct MovimientoExportRow {
    obra_nombre: String,
    fecha: String,
    tipo: String,
    detalle: String,
    monto_cts: Option<i64>,
    estado: String,
    equipo: String,
}

fn pdf_response(bytes: Vec<u8>, filename: &str) -> Response {
    (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "application/pdf".to_owned()),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"{filename}\""),
            ),
        ],
        bytes,
    )
        .into_response()
}

fn xlsx_response(bytes: Vec<u8>, filename: &str) -> Response {
    (
        StatusCode::OK,
        [
            (
                header::CONTENT_TYPE,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".to_owned(),
            ),
            (
                header::CONTENT_DISPOSITION,
                format!("attachment; filename=\"{filename}\""),
            ),
        ],
        bytes,
    )
        .into_response()
}

fn make_header<'a>(
    cfg: &'a ConfiguracionNegocio,
    subtitulo: &'a str,
    titulo: &'a str,
    etiqueta: &'a str,
    footer: &'a str,
) -> PdfHeaderData<'a> {
    PdfHeaderData {
        nombre_comercial: &cfg.nombre_comercial,
        subtitulo_negocio: subtitulo,
        titulo_documento: titulo,
        etiqueta_secundaria: etiqueta,
        footer_texto: footer,
    }
}

fn format_ars_plain(cents: i64) -> String {
    let negativo = cents < 0;
    let abs = cents.unsigned_abs();
    let pesos = abs / 100;
    let dec = abs % 100;
    let pesos_str = format_miles_ar(pesos);
    if negativo {
        format!("-${pesos_str},{dec:02}")
    } else {
        format!("${pesos_str},{dec:02}")
    }
}

fn format_miles_ar(value: u64) -> String {
    let s = value.to_string();
    let mut out = String::with_capacity(s.len() + s.len() / 3);
    for (idx, ch) in s.chars().rev().enumerate() {
        if idx > 0 && idx % 3 == 0 {
            out.push('.');
        }
        out.push(ch);
    }
    out.chars().rev().collect()
}

fn format_qty_plain(milli: i64) -> String {
    let abs = milli.unsigned_abs();
    let entero = abs / 1000;
    let dec = abs % 1000;
    if dec == 0 {
        format!("{entero}")
    } else {
        let dec_str = format!("{dec:03}");
        let trimmed = dec_str.trim_end_matches('0');
        format!("{entero},{trimmed}")
    }
}

fn format_fecha_ar(fecha: &str) -> String {
    let iso = fecha.get(..10).unwrap_or(fecha);
    let mut parts = iso.split('-');
    match (parts.next(), parts.next(), parts.next()) {
        (Some(y), Some(m), Some(d)) if y.len() == 4 => format!("{d}/{m}/{y}"),
        _ => fecha.to_owned(),
    }
}

/// Remito de entrega **sin precios ni importes** (`RN-023`), con 3 espacios de firma.
pub async fn pdf_entrega(
    State(state): State<AppState>,
    Path(entrega_id): Path<i64>,
) -> Result<Response, ApiError> {
    let pool = &state.pool();
    let cfg = obtener_configuracion_pool(pool).await?;

    let ent: Option<EntregaPdfHeader> = sqlx::query_as(
        "SELECT
             e.id, e.fecha_entrega, e.retirador_nombre, e.retirador_dni, e.estado, e.observaciones,
             o.nombre AS obra_nombre, o.direccion AS obra_direccion,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             c.dni_cuit AS cliente_dni, c.telefono AS cliente_telefono
         FROM entregas e
         INNER JOIN obras o ON o.id = e.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE e.id = ?1",
    )
    .bind(entrega_id)
    .fetch_optional(pool)
    .await?;
    let ent = ent.ok_or(DomainError::EntregaNoEncontrada(entrega_id))?;

    let items: Vec<ItemRemitoRow> = sqlx::query_as(
        "SELECT p.codigo, p.descripcion, d.cantidad_m, 'Acopio #' || d.acopio_id AS origen_etiqueta
         FROM detalles_entrega d
         INNER JOIN productos p ON p.id = d.producto_id
         WHERE d.entrega_id = ?1
         UNION ALL
         SELECT p.codigo, p.descripcion, ed.cantidad_m,
                CASE WHEN ed.origen = 'EXCEDENTE' THEN 'Excedente' ELSE 'Directa' END AS origen_etiqueta
         FROM entregas_directas ed
         INNER JOIN productos p ON p.id = ed.producto_id
         WHERE ed.entrega_id = ?1
         ORDER BY 2 ASC, 1 ASC",
    )
    .bind(entrega_id)
    .fetch_all(pool)
    .await?;

    let subtitulo = format!(
        "{} | Tel: {} | CUIT: {}",
        cfg.direccion, cfg.telefono, cfg.cuit
    );
    let footer = format!(
        "{} - {} - {}",
        cfg.nombre_comercial, cfg.direccion, cfg.telefono
    );
    let mut pdf = PdfBuilder::new(make_header(
        &cfg,
        &subtitulo,
        "REMITO DE ENTREGA",
        "Documento no válido como factura",
        &footer,
    ));

    let left = vec![
        format!("Cliente: {}", ent.cliente_nombre),
        format!("DNI/CUIT: {}", ent.cliente_dni),
        format!("Teléfono: {}", ent.cliente_telefono),
        format!("Obra: {}", ent.obra_nombre),
        format!("Dirección: {}", ent.obra_direccion),
    ];
    let right = vec![
        format!("Entrega N.°: {:06}", ent.id),
        format!("Fecha: {}", format_fecha_ar(&ent.fecha_entrega)),
        format!("Retiró: {}", ent.retirador_nombre),
        format!("DNI Retirador: {}", ent.retirador_dni),
        format!("Estado: {}", ent.estado),
    ];
    pdf.draw_info_pair_boxes(("DATOS DEL CLIENTE Y OBRA", &left), ("ENTREGADO A", &right));

    let cols = [
        TableColumn {
            title: "CÓDIGO",
            width: 68.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "DESCRIPCIÓN",
            width: 297.28,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "CANT.",
            width: 70.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "ORIGEN",
            width: 88.0,
            align: TextAlign::Left,
        },
    ];
    let rows: Vec<Vec<String>> = items
        .iter()
        .map(|it| {
            vec![
                it.codigo.clone(),
                it.descripcion.clone(),
                format_qty_plain(it.cantidad_m),
                it.origen_etiqueta.clone(),
            ]
        })
        .collect();
    pdf.draw_table(&cols, &rows, 8.2);

    if let Some(obs) = ent.observaciones.as_deref()
        && !obs.trim().is_empty()
    {
        pdf.draw_paragraph(&format!("Observaciones: {obs}"), 8.2);
    }

    pdf.draw_signatures([
        "Firma Emisor",
        "Aclaración / Sello",
        "Firma y Aclaración Receptor",
    ]);
    let bytes = pdf.finish();
    Ok(pdf_response(
        bytes,
        &format!("remito-entrega-{entrega_id:06}.pdf"),
    ))
}

/// Resumen de estado de cuenta de obra con saldos separados.
pub async fn pdf_resumen_obra(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
) -> Result<Response, ApiError> {
    let pool = &state.pool();
    let cfg = obtener_configuracion_pool(pool).await?;

    let obra: Option<ObraPdfHeader> = sqlx::query_as(
        "SELECT
             o.nombre, o.direccion, o.estado,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             c.dni_cuit AS cliente_dni, c.telefono AS cliente_telefono
         FROM obras o
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE o.id = ?1",
    )
    .bind(obra_id)
    .fetch_optional(pool)
    .await?;
    let obra = obra.ok_or(DomainError::ObraNoEncontrada(obra_id))?;

    let saldos = calcular_saldos_obra_pool(pool, obra_id).await?;
    let acopios: Vec<AcopioPdfRow> = sqlx::query_as(
        "SELECT
             a.id, '' AS obra_nombre, '' AS obra_direccion, '' AS cliente_nombre, '' AS cliente_dni,
             p.codigo AS producto_codigo, p.descripcion AS producto_descripcion,
             a.cantidad_comprometida_m, a.cantidad_entregada_m,
             a.precio_ref_sin_iva_cts, a.descuento_bps,
             a.precio_apl_sin_iva_cts, a.precio_apl_con_iva_cts,
             a.fecha, a.estado, a.observaciones
         FROM acopios a
         INNER JOIN productos p ON p.id = a.producto_id
         WHERE a.obra_id = ?1
         ORDER BY a.fecha DESC, a.id DESC",
    )
    .bind(obra_id)
    .fetch_all(pool)
    .await?;

    let movs: Vec<MovimientoPdfRow> = sqlx::query_as(
        "SELECT fecha, tipo, detalle, monto_cts, estado
         FROM movimientos
         WHERE obra_id = ?1
         ORDER BY fecha DESC, id DESC",
    )
    .bind(obra_id)
    .fetch_all(pool)
    .await?;

    let subtitulo = format!(
        "{} | Tel: {} | CUIT: {}",
        cfg.direccion, cfg.telefono, cfg.cuit
    );
    let footer = format!(
        "{} - {} - {}",
        cfg.nombre_comercial, cfg.direccion, cfg.telefono
    );
    let mut pdf = PdfBuilder::new(make_header(
        &cfg,
        &subtitulo,
        "ESTADO DE CUENTA",
        "Documento no válido como factura",
        &footer,
    ));

    let left = vec![
        format!("Cliente: {}", obra.cliente_nombre),
        format!("DNI/CUIT: {}", obra.cliente_dni),
        format!("Teléfono: {}", obra.cliente_telefono),
    ];
    let right = vec![
        format!("Obra: {}", obra.nombre),
        format!("Dirección: {}", obra.direccion),
        format!("Estado: {}", obra.estado),
    ];
    pdf.draw_info_pair_boxes(("CLIENTE", &left), ("OBRA", &right));

    pdf.draw_balance_strip(
        (
            "SALDO DE ACOPIOS",
            &format_ars_plain(saldos.saldo_acopios_cts),
            saldos.saldo_acopios_cts < 0,
        ),
        (
            "ENTREGAS DIRECTAS / DEUDA",
            &format_ars_plain(saldos.saldo_entregas_directas_cts),
            saldos.saldo_entregas_directas_cts > 0,
        ),
    );

    pdf.draw_section_title("Acopios de la obra");
    let ac_cols = [
        TableColumn {
            title: "FECHA",
            width: 58.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "PRODUCTO",
            width: 175.28,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "COMP.",
            width: 50.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "ENTR.",
            width: 48.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "PEND.",
            width: 48.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "P. UNIT c/IVA",
            width: 82.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "ESTADO",
            width: 62.0,
            align: TextAlign::Left,
        },
    ];
    let ac_rows: Vec<Vec<String>> = acopios
        .iter()
        .map(|a| {
            let pend = (a.cantidad_comprometida_m - a.cantidad_entregada_m).max(0);
            vec![
                format_fecha_ar(&a.fecha),
                format!("{} - {}", a.producto_codigo, a.producto_descripcion),
                format_qty_plain(a.cantidad_comprometida_m),
                format_qty_plain(a.cantidad_entregada_m),
                format_qty_plain(pend),
                format_ars_plain(a.precio_apl_con_iva_cts),
                a.estado.clone(),
            ]
        })
        .collect();
    pdf.draw_table(&ac_cols, &ac_rows, 7.6);

    pdf.draw_section_title("Movimientos registrados");
    let mov_cols = [
        TableColumn {
            title: "FECHA",
            width: 58.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "TIPO",
            width: 82.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "DETALLE",
            width: 233.28,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "MONTO",
            width: 86.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "ESTADO",
            width: 64.0,
            align: TextAlign::Left,
        },
    ];
    let mov_rows: Vec<Vec<String>> = movs
        .iter()
        .map(|m| {
            vec![
                format_fecha_ar(&m.fecha),
                m.tipo.clone(),
                m.detalle.clone(),
                m.monto_cts.map_or_else(|| "-".to_owned(), format_ars_plain),
                m.estado.clone(),
            ]
        })
        .collect();
    pdf.draw_table(&mov_cols, &mov_rows, 7.4);

    let bytes = pdf.finish();
    Ok(pdf_response(
        bytes,
        &format!("estado-cuenta-obra-{obra_id}.pdf"),
    ))
}

/// Comprobante de acopio con precios s/IVA, c/IVA, descuento y subtotal.
pub async fn pdf_acopio(
    State(state): State<AppState>,
    Path(acopio_id): Path<i64>,
) -> Result<Response, ApiError> {
    let pool = &state.pool();
    let cfg = obtener_configuracion_pool(pool).await?;

    let ac: Option<AcopioPdfRow> = sqlx::query_as(
        "SELECT
             a.id, o.nombre AS obra_nombre, o.direccion AS obra_direccion,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             c.dni_cuit AS cliente_dni,
             p.codigo AS producto_codigo, p.descripcion AS producto_descripcion,
             a.cantidad_comprometida_m, a.cantidad_entregada_m,
             a.precio_ref_sin_iva_cts, a.descuento_bps,
             a.precio_apl_sin_iva_cts, a.precio_apl_con_iva_cts,
             a.fecha, a.estado, a.observaciones
         FROM acopios a
         INNER JOIN obras o ON o.id = a.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         INNER JOIN productos p ON p.id = a.producto_id
         WHERE a.id = ?1",
    )
    .bind(acopio_id)
    .fetch_optional(pool)
    .await?;
    let ac = ac.ok_or(DomainError::AcopioNoEncontrado(acopio_id))?;

    let subtotal = Cents::from_qty_and_unit_price(
        MilliQty::new(ac.cantidad_comprometida_m)?,
        Cents::new(ac.precio_apl_con_iva_cts),
    )?
    .get();
    let desc_pct = format!("{:.2}%", (ac.descuento_bps as f64) / 100.0).replace('.', ",");

    let subtitulo = format!(
        "{} | Tel: {} | CUIT: {}",
        cfg.direccion, cfg.telefono, cfg.cuit
    );
    let footer = format!(
        "{} - {} - {}",
        cfg.nombre_comercial, cfg.direccion, cfg.telefono
    );
    let mut pdf = PdfBuilder::new(make_header(
        &cfg,
        &subtitulo,
        "COMPROBANTE DE ACOPIO",
        "Documento no válido como factura",
        &footer,
    ));

    let left = vec![
        format!("Cliente: {}", ac.cliente_nombre),
        format!("DNI/CUIT: {}", ac.cliente_dni),
        format!("Obra: {}", ac.obra_nombre),
        format!("Dirección: {}", ac.obra_direccion),
    ];
    let right = vec![
        format!("Acopio N.°: {:06}", ac.id),
        format!("Fecha: {}", format_fecha_ar(&ac.fecha)),
        format!("Estado: {}", ac.estado),
        format!(
            "Ref. s/IVA: {}",
            format_ars_plain(ac.precio_ref_sin_iva_cts)
        ),
    ];
    pdf.draw_info_pair_boxes(("CLIENTE Y OBRA", &left), ("DATOS DEL ACOPIO", &right));

    let cols = [
        TableColumn {
            title: "CÓDIGO",
            width: 58.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "DESCRIPCIÓN",
            width: 159.28,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "CANT.",
            width: 50.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "P. s/IVA",
            width: 72.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "DESC.",
            width: 44.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "P. c/IVA",
            width: 68.0,
            align: TextAlign::Right,
        },
        TableColumn {
            title: "SUBTOTAL",
            width: 72.0,
            align: TextAlign::Right,
        },
    ];
    let rows = vec![vec![
        ac.producto_codigo,
        ac.producto_descripcion,
        format_qty_plain(ac.cantidad_comprometida_m),
        format_ars_plain(ac.precio_apl_sin_iva_cts),
        desc_pct,
        format_ars_plain(ac.precio_apl_con_iva_cts),
        format_ars_plain(subtotal),
    ]];
    pdf.draw_table(&cols, &rows, 7.6);

    if let Some(obs) = ac.observaciones.as_deref()
        && !obs.trim().is_empty()
    {
        pdf.draw_paragraph(&format!("Observaciones: {obs}"), 8.2);
    }

    let bytes = pdf.finish();
    Ok(pdf_response(
        bytes,
        &format!("comprobante-acopio-{acopio_id:06}.pdf"),
    ))
}

/// Comprobante de pago / recibo interno.
pub async fn pdf_pago(
    State(state): State<AppState>,
    Path(pago_id): Path<i64>,
) -> Result<Response, ApiError> {
    let pool = &state.pool();
    let cfg = obtener_configuracion_pool(pool).await?;

    let pago: Option<PagoPdfRow> = sqlx::query_as(
        "SELECT
             p.id, o.nombre AS obra_nombre, o.direccion AS obra_direccion,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             c.dni_cuit AS cliente_dni,
             p.monto_total_cts, p.monto_remanente_cts, p.fecha_pago,
             p.medio_pago, p.numero_recibo, p.estado, p.observaciones
         FROM pagos_aportes p
         INNER JOIN obras o ON o.id = p.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE p.id = ?1",
    )
    .bind(pago_id)
    .fetch_optional(pool)
    .await?;
    let pago = pago.ok_or(DomainError::OperacionNoEncontrada("pagos_aportes", pago_id))?;

    let subtitulo = format!(
        "{} | Tel: {} | CUIT: {}",
        cfg.direccion, cfg.telefono, cfg.cuit
    );
    let footer = format!(
        "{} - {} - {}",
        cfg.nombre_comercial, cfg.direccion, cfg.telefono
    );
    let mut pdf = PdfBuilder::new(make_header(
        &cfg,
        &subtitulo,
        "RECIBO DE PAGO",
        "Comprobante interno no fiscal",
        &footer,
    ));

    let left = vec![
        format!("Cliente: {}", pago.cliente_nombre),
        format!("DNI/CUIT: {}", pago.cliente_dni),
        format!("Obra: {}", pago.obra_nombre),
        format!("Dirección: {}", pago.obra_direccion),
    ];
    let right = vec![
        format!("Pago N.°: {:06}", pago.id),
        format!("Fecha: {}", format_fecha_ar(&pago.fecha_pago)),
        format!("Medio: {}", pago.medio_pago),
        format!("Estado: {}", pago.estado),
    ];
    pdf.draw_info_pair_boxes(("CLIENTE Y OBRA", &left), ("DATOS DEL PAGO", &right));

    let cols = [
        TableColumn {
            title: "CONCEPTO",
            width: 243.28,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "MEDIO",
            width: 90.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "RECIBO",
            width: 90.0,
            align: TextAlign::Left,
        },
        TableColumn {
            title: "IMPORTE",
            width: 100.0,
            align: TextAlign::Right,
        },
    ];
    let rows = vec![vec![
        format!("Pago / aporte para acopios en {}", pago.obra_nombre),
        pago.medio_pago,
        pago.numero_recibo.unwrap_or_else(|| "-".to_owned()),
        format_ars_plain(pago.monto_total_cts),
    ]];
    pdf.draw_table(&cols, &rows, 8.2);

    pdf.draw_balance_strip(
        (
            "IMPORTE RECIBIDO",
            &format_ars_plain(pago.monto_total_cts),
            false,
        ),
        (
            "SALDO DISPONIBLE DEL PAGO",
            &format_ars_plain(pago.monto_remanente_cts),
            false,
        ),
    );

    if let Some(obs) = pago.observaciones.as_deref()
        && !obs.trim().is_empty()
    {
        pdf.draw_paragraph(&format!("Observaciones: {obs}"), 8.2);
    }

    pdf.draw_spacer(12.0);
    pdf.draw_paragraph(
        &format!(
            "Emitido por {}. Email: {}.",
            cfg.nombre_comercial, cfg.email
        ),
        7.8,
    );

    let bytes = pdf.finish();
    Ok(pdf_response(
        bytes,
        &format!("recibo-pago-{pago_id:06}.pdf"),
    ))
}

/// Exporta el historial completo de un cliente (multi-obra) a `.xlsx` con 3 hojas formateadas.
pub async fn exportar_excel_cliente(
    State(state): State<AppState>,
    Path(cliente_id): Path<i64>,
) -> Result<Response, ApiError> {
    let pool = &state.pool();
    let cliente: Option<ClienteExportRow> = sqlx::query_as(
        "SELECT
             CASE
                 WHEN apellido IS NULL OR trim(apellido) = '' THEN nombre_razon_social
                 ELSE apellido || ', ' || nombre_razon_social
             END AS nombre,
             dni_cuit, telefono, activo
         FROM clientes
         WHERE id = ?1",
    )
    .bind(cliente_id)
    .fetch_optional(pool)
    .await?;
    let cliente = cliente.ok_or(DomainError::ClienteNoEncontrado(cliente_id))?;

    let obras: Vec<ObraExportRow> = sqlx::query_as(
        "SELECT id, nombre, direccion, estado
         FROM obras
         WHERE cliente_id = ?1
         ORDER BY nombre ASC, id ASC",
    )
    .bind(cliente_id)
    .fetch_all(pool)
    .await?;

    let mut saldos_por_obra = Vec::with_capacity(obras.len());
    for obra in &obras {
        saldos_por_obra.push(calcular_saldos_obra_pool(pool, obra.id).await?);
    }

    let acopios: Vec<AcopioExportRow> = sqlx::query_as(
        "SELECT
             o.nombre AS obra_nombre, a.fecha, p.codigo, p.descripcion,
             a.cantidad_comprometida_m, a.cantidad_entregada_m,
             a.precio_apl_sin_iva_cts, a.precio_apl_con_iva_cts, a.estado
         FROM acopios a
         INNER JOIN obras o ON o.id = a.obra_id
         INNER JOIN productos p ON p.id = a.producto_id
         WHERE o.cliente_id = ?1
         ORDER BY o.nombre ASC, a.fecha DESC, a.id DESC",
    )
    .bind(cliente_id)
    .fetch_all(pool)
    .await?;

    let movs: Vec<MovimientoExportRow> = sqlx::query_as(
        "SELECT
             o.nombre AS obra_nombre, m.fecha, m.tipo, m.detalle,
             m.monto_cts, m.estado, m.equipo
         FROM movimientos m
         INNER JOIN obras o ON o.id = m.obra_id
         WHERE o.cliente_id = ?1
         ORDER BY m.fecha DESC, m.id DESC",
    )
    .bind(cliente_id)
    .fetch_all(pool)
    .await?;

    let bytes = build_cliente_workbook(&cliente, &obras, &saldos_por_obra, &acopios, &movs)
        .map_err(|err| {
            tracing::error!("Error al generar archivo Excel del cliente {cliente_id}: {err}");
            ApiError::new(
                StatusCode::INTERNAL_SERVER_ERROR,
                "No se pudo generar el archivo Excel del cliente",
            )
        })?;

    Ok(xlsx_response(
        bytes,
        &format!("historial-cliente-{cliente_id}.xlsx"),
    ))
}

fn build_cliente_workbook(
    cliente: &ClienteExportRow,
    obras: &[ObraExportRow],
    saldos: &[pedemonte_domain::ResumenSaldosObra],
    acopios: &[AcopioExportRow],
    movs: &[MovimientoExportRow],
) -> Result<Vec<u8>, rust_xlsxwriter::XlsxError> {
    let mut wb = Workbook::new();
    let header_fmt = Format::new()
        .set_bold()
        .set_font_color(Color::White)
        .set_background_color(Color::RGB(0xC5171A));
    let title_fmt = Format::new().set_bold().set_font_size(13);
    let label_fmt = Format::new().set_bold();
    let wrap_fmt = Format::new().set_text_wrap();
    let ars_fmt = Format::new().set_num_format("$#,##0.00");
    let ars_bold_fmt = Format::new().set_bold().set_num_format("$#,##0.00");
    let qty_fmt = Format::new().set_num_format("#,##0.###");

    // Hoja 1: Resumen
    let ws1 = wb.add_worksheet();
    ws1.set_name("Resumen")?;
    ws1.set_column_width(0, 26.0)?;
    ws1.set_column_width(1, 34.0)?;
    ws1.set_column_width(2, 14.0)?;
    ws1.set_column_width(3, 22.0)?;
    ws1.set_column_width(4, 24.0)?;

    ws1.write_string_with_format(
        0,
        0,
        "Historial de Cliente - Pedemonte Materiales",
        &title_fmt,
    )?;
    ws1.write_string_with_format(2, 0, "Cliente", &label_fmt)?;
    ws1.write_string(2, 1, &cliente.nombre)?;
    ws1.write_string_with_format(3, 0, "DNI / CUIT", &label_fmt)?;
    ws1.write_string(3, 1, &cliente.dni_cuit)?;
    ws1.write_string_with_format(4, 0, "Teléfono", &label_fmt)?;
    ws1.write_string(4, 1, &cliente.telefono)?;
    ws1.write_string_with_format(5, 0, "Estado", &label_fmt)?;
    ws1.write_string(
        5,
        1,
        if cliente.activo != 0 {
            "Activo"
        } else {
            "Inactivo"
        },
    )?;

    for (col, title) in [
        (0, "Obra"),
        (1, "Dirección"),
        (2, "Estado"),
        (3, "Saldo acopios (ARS)"),
        (4, "Entregas directas (ARS)"),
    ] {
        ws1.write_string_with_format(7, col, title, &header_fmt)?;
    }

    let mut total_acopios = 0.0f64;
    let mut total_directas = 0.0f64;
    for (idx, (obra, saldo)) in obras.iter().zip(saldos.iter()).enumerate() {
        let row = 8 + idx as u32;
        let ac_ars = (saldo.saldo_acopios_cts as f64) / 100.0;
        let dir_ars = (saldo.saldo_entregas_directas_cts as f64) / 100.0;
        total_acopios += ac_ars;
        total_directas += dir_ars;
        ws1.write_string_with_format(row, 0, &obra.nombre, &wrap_fmt)?;
        ws1.write_string_with_format(row, 1, &obra.direccion, &wrap_fmt)?;
        ws1.write_string(row, 2, &obra.estado)?;
        ws1.write_number_with_format(row, 3, ac_ars, &ars_fmt)?;
        ws1.write_number_with_format(row, 4, dir_ars, &ars_fmt)?;
    }
    let total_row = 8 + obras.len() as u32;
    ws1.write_string_with_format(total_row, 2, "TOTAL", &label_fmt)?;
    ws1.write_number_with_format(total_row, 3, total_acopios, &ars_bold_fmt)?;
    ws1.write_number_with_format(total_row, 4, total_directas, &ars_bold_fmt)?;

    // Hoja 2: Acopios
    let ws2 = wb.add_worksheet();
    ws2.set_name("Acopios")?;
    ws2.set_freeze_panes(1, 0)?;
    for (col, (title, width)) in [
        ("Obra", 22.0),
        ("Fecha", 13.0),
        ("Código", 12.0),
        ("Descripción", 38.0),
        ("Comprometido", 14.0),
        ("Entregado", 12.0),
        ("Pendiente", 12.0),
        ("Precio s/IVA", 16.0),
        ("Precio c/IVA", 16.0),
        ("Estado", 13.0),
    ]
    .iter()
    .enumerate()
    {
        ws2.set_column_width(col as u16, *width)?;
        ws2.write_string_with_format(0, col as u16, *title, &header_fmt)?;
    }
    for (idx, a) in acopios.iter().enumerate() {
        let row = 1 + idx as u32;
        let pend = (a.cantidad_comprometida_m - a.cantidad_entregada_m).max(0);
        ws2.write_string_with_format(row, 0, &a.obra_nombre, &wrap_fmt)?;
        ws2.write_string(row, 1, format_fecha_ar(&a.fecha))?;
        ws2.write_string(row, 2, &a.codigo)?;
        ws2.write_string_with_format(row, 3, &a.descripcion, &wrap_fmt)?;
        ws2.write_number_with_format(
            row,
            4,
            (a.cantidad_comprometida_m as f64) / 1000.0,
            &qty_fmt,
        )?;
        ws2.write_number_with_format(row, 5, (a.cantidad_entregada_m as f64) / 1000.0, &qty_fmt)?;
        ws2.write_number_with_format(row, 6, (pend as f64) / 1000.0, &qty_fmt)?;
        ws2.write_number_with_format(row, 7, (a.precio_apl_sin_iva_cts as f64) / 100.0, &ars_fmt)?;
        ws2.write_number_with_format(row, 8, (a.precio_apl_con_iva_cts as f64) / 100.0, &ars_fmt)?;
        ws2.write_string(row, 9, &a.estado)?;
    }

    // Hoja 3: Movimientos
    let ws3 = wb.add_worksheet();
    ws3.set_name("Movimientos")?;
    ws3.set_freeze_panes(1, 0)?;
    for (col, (title, width)) in [
        ("Obra", 22.0),
        ("Fecha", 13.0),
        ("Tipo", 18.0),
        ("Detalle", 46.0),
        ("Monto (ARS)", 16.0),
        ("Estado", 13.0),
        ("Equipo", 18.0),
    ]
    .iter()
    .enumerate()
    {
        ws3.set_column_width(col as u16, *width)?;
        ws3.write_string_with_format(0, col as u16, *title, &header_fmt)?;
    }
    for (idx, m) in movs.iter().enumerate() {
        let row = 1 + idx as u32;
        ws3.write_string_with_format(row, 0, &m.obra_nombre, &wrap_fmt)?;
        ws3.write_string(row, 1, format_fecha_ar(&m.fecha))?;
        ws3.write_string(row, 2, &m.tipo)?;
        ws3.write_string_with_format(row, 3, &m.detalle, &wrap_fmt)?;
        if let Some(cts) = m.monto_cts {
            ws3.write_number_with_format(row, 4, (cts as f64) / 100.0, &ars_fmt)?;
        }
        ws3.write_string(row, 5, &m.estado)?;
        ws3.write_string(row, 6, &m.equipo)?;
    }

    wb.save_to_buffer()
}
