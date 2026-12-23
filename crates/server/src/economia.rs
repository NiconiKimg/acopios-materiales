use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use pedemonte_domain::{
    DomainError, ImputacionFifo, MedioPago, ResultadoFifo, TramoAporteFifo, calcular_item_acopio,
    calcular_saldos_obra, consumir_aportes_fifo, es_precio_comodin, validar_campo_obligatorio,
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Sqlite, SqlitePool, Transaction};

use crate::error::ApiError;
use crate::http::AppState;
use crate::obras::ObraResponse;

#[derive(Debug, Clone, Deserialize)]
pub struct RegistrarPagoInput {
    pub monto_total_cts: i64,
    pub fecha_pago: String,
    pub medio_pago: String,
    pub numero_recibo: Option<String>,
    pub observaciones: Option<String>,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PagoResponse {
    pub id: i64,
    pub obra_id: i64,
    pub monto_total_cts: i64,
    pub monto_remanente_cts: i64,
    pub fecha_pago: String,
    pub medio_pago: MedioPago,
    pub numero_recibo: Option<String>,
    pub estado: String,
    pub observaciones: Option<String>,
    pub equipo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoPago {
    pub pago: PagoResponse,
    pub saldo_acopios_cts: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ItemAcopioInput {
    pub producto_id: i64,
    pub cantidad_m: i64,
    pub descuento_bps: Option<u16>,
    pub precio_especial_sin_iva_cts: Option<i64>,
    pub precio_especial_con_iva_cts: Option<i64>,
    #[serde(default)]
    pub actualizar_catalogo: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RegistrarAcopioRequest {
    pub fecha: String,
    pub observaciones: Option<String>,
    pub equipo: Option<String>,
    pub items: Vec<ItemAcopioInput>,
    pub pago_asociado: Option<RegistrarPagoInput>,
    #[serde(default)]
    pub aplicar_fifo: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AcopioResponse {
    pub id: i64,
    pub obra_id: i64,
    pub producto_id: i64,
    pub producto_codigo: String,
    pub producto_descripcion: String,
    pub cantidad_comprometida_m: i64,
    pub cantidad_entregada_m: i64,
    pub cantidad_pendiente_m: i64,
    pub precio_ref_sin_iva_cts: i64,
    pub precio_ref_con_iva_cts: i64,
    pub descuento_bps: i64,
    pub precio_apl_sin_iva_cts: i64,
    pub precio_apl_con_iva_cts: i64,
    pub fecha: String,
    pub estado: String,
    pub observaciones: Option<String>,
    pub equipo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoAcopio {
    pub acopios: Vec<AcopioResponse>,
    pub pago_asociado: Option<PagoResponse>,
    pub imputaciones_fifo: Vec<ImputacionFifo>,
    pub saldo_acopios_cts: i64,
    pub advertencia_saldo_negativo: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MovimientoResumen {
    pub id: i64,
    pub tipo: String,
    pub ref_entidad: String,
    pub ref_id: i64,
    pub monto_cts: Option<i64>,
    pub detalle: String,
    pub observaciones: Option<String>,
    pub fecha: String,
    pub estado: String,
    pub equipo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResumenObraResponse {
    pub obra: ObraResponse,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
    pub acopios: Vec<AcopioResponse>,
    pub pagos: Vec<PagoResponse>,
    pub movimientos: Vec<MovimientoResumen>,
}

#[derive(FromRow)]
struct PagoRow {
    id: i64,
    obra_id: i64,
    monto_total_cts: i64,
    monto_remanente_cts: i64,
    fecha_pago: String,
    medio_pago: String,
    numero_recibo: Option<String>,
    estado: String,
    observaciones: Option<String>,
    equipo: String,
}

impl TryFrom<PagoRow> for PagoResponse {
    type Error = DomainError;

    fn try_from(row: PagoRow) -> Result<Self, Self::Error> {
        Ok(Self {
            id: row.id,
            obra_id: row.obra_id,
            monto_total_cts: row.monto_total_cts,
            monto_remanente_cts: row.monto_remanente_cts,
            fecha_pago: row.fecha_pago,
            medio_pago: MedioPago::try_from(row.medio_pago.as_str())?,
            numero_recibo: row.numero_recibo,
            estado: row.estado,
            observaciones: row.observaciones,
            equipo: row.equipo,
        })
    }
}

#[derive(FromRow)]
struct AcopioRow {
    id: i64,
    obra_id: i64,
    producto_id: i64,
    producto_codigo: String,
    producto_descripcion: String,
    cantidad_comprometida_m: i64,
    cantidad_entregada_m: i64,
    precio_ref_sin_iva_cts: i64,
    precio_ref_con_iva_cts: i64,
    descuento_bps: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    fecha: String,
    estado: String,
    observaciones: Option<String>,
    equipo: String,
}

impl From<AcopioRow> for AcopioResponse {
    fn from(row: AcopioRow) -> Self {
        let pendiente = (row.cantidad_comprometida_m - row.cantidad_entregada_m).max(0);
        Self {
            id: row.id,
            obra_id: row.obra_id,
            producto_id: row.producto_id,
            producto_codigo: row.producto_codigo,
            producto_descripcion: row.producto_descripcion,
            cantidad_comprometida_m: row.cantidad_comprometida_m,
            cantidad_entregada_m: row.cantidad_entregada_m,
            cantidad_pendiente_m: pendiente,
            precio_ref_sin_iva_cts: row.precio_ref_sin_iva_cts,
            precio_ref_con_iva_cts: row.precio_ref_con_iva_cts,
            descuento_bps: row.descuento_bps,
            precio_apl_sin_iva_cts: row.precio_apl_sin_iva_cts,
            precio_apl_con_iva_cts: row.precio_apl_con_iva_cts,
            fecha: row.fecha,
            estado: row.estado,
            observaciones: row.observaciones,
            equipo: row.equipo,
        }
    }
}

#[derive(FromRow)]
struct MovimientoRow {
    id: i64,
    tipo: String,
    ref_entidad: String,
    ref_id: i64,
    monto_cts: Option<i64>,
    detalle: String,
    observaciones: Option<String>,
    fecha: String,
    estado: String,
    equipo: String,
}

impl From<MovimientoRow> for MovimientoResumen {
    fn from(row: MovimientoRow) -> Self {
        Self {
            id: row.id,
            tipo: row.tipo,
            ref_entidad: row.ref_entidad,
            ref_id: row.ref_id,
            monto_cts: row.monto_cts,
            detalle: row.detalle,
            observaciones: row.observaciones,
            fecha: row.fecha,
            estado: row.estado,
            equipo: row.equipo,
        }
    }
}

#[derive(FromRow)]
struct ObraSimpleRow {
    id: i64,
    cliente_id: i64,
    nombre: String,
    direccion: String,
    observaciones: Option<String>,
    estado: String,
    creado_en: String,
    actualizado_en: String,
}

pub async fn registrar_pago(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
    Json(input): Json<RegistrarPagoInput>,
) -> Result<(StatusCode, Json<ResultadoPago>), ApiError> {
    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    verificar_obra_existe(&mut tx, obra_id).await?;

    let pago = insertar_pago_tx(&mut tx, obra_id, &input).await?;
    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(ResultadoPago {
            pago,
            saldo_acopios_cts: saldos.saldo_acopios_cts,
        }),
    ))
}

pub async fn registrar_acopio(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
    Json(req): Json<RegistrarAcopioRequest>,
) -> Result<(StatusCode, Json<ResultadoAcopio>), ApiError> {
    if req.items.is_empty() {
        return Err(DomainError::AcopioSinItems.into());
    }
    let fecha = validar_campo_obligatorio("fecha", &req.fecha)?.to_owned();
    let equipo = normalizar_equipo(req.equipo.as_deref());
    let obs_acopio = normalizar_opcional(req.observaciones.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    verificar_obra_existe(&mut tx, obra_id).await?;

    let pago_asociado = match req.pago_asociado.as_ref() {
        Some(pago_input) => Some(insertar_pago_tx(&mut tx, obra_id, pago_input).await?),
        None => None,
    };

    let mut acopios_creados = Vec::with_capacity(req.items.len());
    let mut imputaciones_fifo = Vec::new();

    for item in &req.items {
        let prod: Option<(String, String, i64, i64)> = sqlx::query_as(
            "SELECT codigo, descripcion, precio_sin_iva_cts, precio_con_iva_cts
             FROM productos
             WHERE id = ?1",
        )
        .bind(item.producto_id)
        .fetch_optional(&mut *tx)
        .await?;

        let (codigo, descripcion, ref_sin_iva, ref_con_iva) =
            prod.ok_or(DomainError::ProductoNoEncontrado(item.producto_id))?;

        let tiene_precio_manual = item.precio_especial_sin_iva_cts.is_some()
            || item.precio_especial_con_iva_cts.is_some();
        if es_precio_comodin(ref_sin_iva, ref_con_iva) && !tiene_precio_manual {
            return Err(DomainError::PrecioManualRequerido(descripcion).into());
        }

        let calc = calcular_item_acopio(
            item.cantidad_m,
            ref_sin_iva,
            ref_con_iva,
            item.descuento_bps,
            item.precio_especial_sin_iva_cts,
            item.precio_especial_con_iva_cts,
        )?;

        let res_acopio = sqlx::query(
            "INSERT INTO acopios (
                 obra_id, producto_id, cantidad_comprometida_m, cantidad_entregada_m,
                 precio_ref_sin_iva_cts, precio_ref_con_iva_cts, descuento_bps,
                 precio_apl_sin_iva_cts, precio_apl_con_iva_cts, fecha, estado, observaciones, equipo
             ) VALUES (?1, ?2, ?3, 0, ?4, ?5, ?6, ?7, ?8, ?9, 'VIGENTE', ?10, ?11)",
        )
        .bind(obra_id)
        .bind(item.producto_id)
        .bind(calc.cantidad_m.get())
        .bind(calc.precio_ref_sin_iva_cts.get())
        .bind(calc.precio_ref_con_iva_cts.get())
        .bind(i64::from(calc.descuento_bps.get()))
        .bind(calc.precio_apl_sin_iva_cts.get())
        .bind(calc.precio_apl_con_iva_cts.get())
        .bind(&fecha)
        .bind(obs_acopio.as_deref())
        .bind(&equipo)
        .execute(&mut *tx)
        .await?;

        let acopio_id = res_acopio.last_insert_rowid();
        let detalle = format!("{codigo} - {descripcion}");

        sqlx::query(
            "INSERT INTO movimientos (
                 obra_id, tipo, ref_entidad, ref_id, monto_cts, detalle, observaciones, fecha, estado, equipo
             ) VALUES (?1, 'ACOPIO', 'acopios', ?2, ?3, ?4, ?5, ?6, 'ACTIVO', ?7)",
        )
        .bind(obra_id)
        .bind(acopio_id)
        .bind(calc.subtotal_con_iva_cts.get())
        .bind(&detalle)
        .bind(obs_acopio.as_deref())
        .bind(&fecha)
        .bind(&equipo)
        .execute(&mut *tx)
        .await?;

        if item.actualizar_catalogo && calc.precio_modificado_catalogo {
            sqlx::query(
                "UPDATE productos
                 SET precio_sin_iva_cts = ?1,
                     precio_con_iva_cts = ?2,
                     actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                 WHERE id = ?3",
            )
            .bind(calc.precio_apl_sin_iva_cts.get())
            .bind(calc.precio_apl_con_iva_cts.get())
            .bind(item.producto_id)
            .execute(&mut *tx)
            .await?;

            sqlx::query(
                "INSERT INTO historial_precios (
                     producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
                 ) VALUES (?1, ?2, ?3, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), 'ACOPIO')",
            )
            .bind(item.producto_id)
            .bind(calc.precio_apl_sin_iva_cts.get())
            .bind(calc.precio_apl_con_iva_cts.get())
            .execute(&mut *tx)
            .await?;
        }

        if req.aplicar_fifo {
            let resultado_fifo = aplicar_fifo_tx(
                &mut tx,
                obra_id,
                item.producto_id,
                Some(acopio_id),
                None,
                calc.cantidad_m,
                &fecha,
            )
            .await?;
            imputaciones_fifo.extend(resultado_fifo.imputaciones);
        }

        acopios_creados.push(AcopioResponse {
            id: acopio_id,
            obra_id,
            producto_id: item.producto_id,
            producto_codigo: codigo,
            producto_descripcion: descripcion,
            cantidad_comprometida_m: calc.cantidad_m.get(),
            cantidad_entregada_m: 0,
            cantidad_pendiente_m: calc.cantidad_m.get(),
            precio_ref_sin_iva_cts: calc.precio_ref_sin_iva_cts.get(),
            precio_ref_con_iva_cts: calc.precio_ref_con_iva_cts.get(),
            descuento_bps: i64::from(calc.descuento_bps.get()),
            precio_apl_sin_iva_cts: calc.precio_apl_sin_iva_cts.get(),
            precio_apl_con_iva_cts: calc.precio_apl_con_iva_cts.get(),
            fecha: fecha.clone(),
            estado: "VIGENTE".to_owned(),
            observaciones: obs_acopio.clone(),
            equipo: equipo.clone(),
        });
    }

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    let advertencia_saldo_negativo = if saldos.saldo_acopios_cts < 0 {
        Some("El acopio supera el saldo disponible y la obra quedó con saldo negativo".to_owned())
    } else {
        None
    };

    Ok((
        StatusCode::CREATED,
        Json(ResultadoAcopio {
            acopios: acopios_creados,
            pago_asociado,
            imputaciones_fifo,
            saldo_acopios_cts: saldos.saldo_acopios_cts,
            advertencia_saldo_negativo,
        }),
    ))
}

pub async fn obtener_resumen_obra(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
) -> Result<Json<ResumenObraResponse>, ApiError> {
    let pool = &state.pool();
    let obra_row: Option<ObraSimpleRow> = sqlx::query_as(
        "SELECT id, cliente_id, nombre, direccion, observaciones, estado, creado_en, actualizado_en
         FROM obras
         WHERE id = ?1",
    )
    .bind(obra_id)
    .fetch_optional(pool)
    .await?;

    let obra_row = obra_row.ok_or(DomainError::ObraNoEncontrada(obra_id))?;
    let obra = ObraResponse {
        id: obra_row.id,
        cliente_id: obra_row.cliente_id,
        nombre: obra_row.nombre,
        direccion: obra_row.direccion,
        observaciones: obra_row.observaciones,
        estado: pedemonte_domain::EstadoObra::try_from(obra_row.estado.as_str())?,
        creado_en: obra_row.creado_en,
        actualizado_en: obra_row.actualizado_en,
    };

    let acopio_rows: Vec<AcopioRow> = sqlx::query_as(
        "SELECT
             a.id, a.obra_id, a.producto_id,
             p.codigo AS producto_codigo,
             p.descripcion AS producto_descripcion,
             a.cantidad_comprometida_m, a.cantidad_entregada_m,
             a.precio_ref_sin_iva_cts, a.precio_ref_con_iva_cts, a.descuento_bps,
             a.precio_apl_sin_iva_cts, a.precio_apl_con_iva_cts,
             a.fecha, a.estado, a.observaciones, a.equipo
         FROM acopios a
         INNER JOIN productos p ON p.id = a.producto_id
         WHERE a.obra_id = ?1
         ORDER BY a.fecha DESC, a.id DESC",
    )
    .bind(obra_id)
    .fetch_all(pool)
    .await?;

    let pago_rows: Vec<PagoRow> = sqlx::query_as(
        "SELECT id, obra_id, monto_total_cts, monto_remanente_cts, fecha_pago,
                medio_pago, numero_recibo, estado, observaciones, equipo
         FROM pagos_aportes
         WHERE obra_id = ?1
         ORDER BY fecha_pago ASC, id ASC",
    )
    .bind(obra_id)
    .fetch_all(pool)
    .await?;

    let mov_rows: Vec<MovimientoRow> = sqlx::query_as(
        "SELECT id, tipo, ref_entidad, ref_id, monto_cts, detalle, observaciones, fecha, estado, equipo
         FROM movimientos
         WHERE obra_id = ?1
         ORDER BY fecha DESC, id DESC",
    )
    .bind(obra_id)
    .fetch_all(pool)
    .await?;

    let saldos = calcular_saldos_obra_pool(pool, obra_id).await?;

    Ok(Json(ResumenObraResponse {
        obra,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
        acopios: acopio_rows.into_iter().map(AcopioResponse::from).collect(),
        pagos: pago_rows
            .into_iter()
            .map(PagoResponse::try_from)
            .collect::<Result<Vec<_>, _>>()?,
        movimientos: mov_rows.into_iter().map(MovimientoResumen::from).collect(),
    }))
}

pub(crate) async fn verificar_obra_existe(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
) -> Result<(), ApiError> {
    let existe: Option<i64> = sqlx::query_scalar("SELECT id FROM obras WHERE id = ?1")
        .bind(obra_id)
        .fetch_optional(&mut **tx)
        .await?;
    if existe.is_none() {
        return Err(DomainError::ObraNoEncontrada(obra_id).into());
    }
    Ok(())
}

async fn insertar_pago_tx(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    input: &RegistrarPagoInput,
) -> Result<PagoResponse, ApiError> {
    if input.monto_total_cts <= 0 {
        return Err(DomainError::MontoInvalido.into());
    }
    let fecha_pago = validar_campo_obligatorio("fecha_pago", &input.fecha_pago)?.to_owned();
    let medio_pago = MedioPago::try_from(input.medio_pago.as_str())?;
    let numero_recibo = normalizar_opcional(input.numero_recibo.as_deref());
    let observaciones = normalizar_opcional(input.observaciones.as_deref());
    let equipo = normalizar_equipo(input.equipo.as_deref());

    let res = sqlx::query(
        "INSERT INTO pagos_aportes (
             obra_id, monto_total_cts, monto_remanente_cts, fecha_pago,
             medio_pago, numero_recibo, estado, observaciones, equipo
         ) VALUES (?1, ?2, ?2, ?3, ?4, ?5, 'CONFIRMADO', ?6, ?7)",
    )
    .bind(obra_id)
    .bind(input.monto_total_cts)
    .bind(&fecha_pago)
    .bind(medio_pago.as_str())
    .bind(numero_recibo.as_deref())
    .bind(observaciones.as_deref())
    .bind(&equipo)
    .execute(&mut **tx)
    .await?;

    let pago_id = res.last_insert_rowid();
    let detalle = match numero_recibo.as_deref() {
        Some(rec) => format!("Pago ({}) - Recibo {rec}", medio_pago.as_str()),
        None => format!("Pago ({})", medio_pago.as_str()),
    };

    sqlx::query(
        "INSERT INTO movimientos (
             obra_id, tipo, ref_entidad, ref_id, monto_cts, detalle, observaciones, fecha, estado, equipo
         ) VALUES (?1, 'PAGO', 'pagos_aportes', ?2, ?3, ?4, ?5, ?6, 'ACTIVO', ?7)",
    )
    .bind(obra_id)
    .bind(pago_id)
    .bind(input.monto_total_cts)
    .bind(&detalle)
    .bind(observaciones.as_deref())
    .bind(&fecha_pago)
    .bind(&equipo)
    .execute(&mut **tx)
    .await?;

    Ok(PagoResponse {
        id: pago_id,
        obra_id,
        monto_total_cts: input.monto_total_cts,
        monto_remanente_cts: input.monto_total_cts,
        fecha_pago,
        medio_pago,
        numero_recibo,
        estado: "CONFIRMADO".to_owned(),
        observaciones,
        equipo,
    })
}

pub(crate) async fn aplicar_fifo_tx(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    producto_id: i64,
    acopio_id: Option<i64>,
    entrega_id: Option<i64>,
    cantidad_m: pedemonte_domain::MilliQty,
    fecha_operacion: &str,
) -> Result<ResultadoFifo, ApiError> {
    let pagos: Vec<(i64, i64, String)> = sqlx::query_as(
        "SELECT id, monto_remanente_cts, fecha_pago
         FROM pagos_aportes
         WHERE obra_id = ?1 AND estado = 'CONFIRMADO' AND monto_remanente_cts > 0
         ORDER BY fecha_pago ASC, id ASC",
    )
    .bind(obra_id)
    .fetch_all(&mut **tx)
    .await?;

    let mut tramos = Vec::with_capacity(pagos.len());
    for (pago_id, remanente, fecha_pago) in pagos {
        let hist: Option<(i64, i64, String)> = sqlx::query_as(
            "SELECT precio_sin_iva_cts, precio_con_iva_cts, vigente_desde
             FROM historial_precios
             WHERE producto_id = ?1 AND vigente_desde <= ?2
             ORDER BY vigente_desde DESC, id DESC
             LIMIT 1",
        )
        .bind(producto_id)
        .bind(&fecha_pago)
        .fetch_optional(&mut **tx)
        .await?;

        let (precio_sin, precio_con, fecha_precio) = match hist {
            Some(row) => row,
            None => {
                let oldest: Option<(i64, i64, String)> = sqlx::query_as(
                    "SELECT precio_sin_iva_cts, precio_con_iva_cts, vigente_desde
                     FROM historial_precios
                     WHERE producto_id = ?1
                     ORDER BY vigente_desde ASC, id ASC
                     LIMIT 1",
                )
                .bind(producto_id)
                .fetch_optional(&mut **tx)
                .await?;
                match oldest {
                    Some(row) => row,
                    None => continue,
                }
            }
        };

        tramos.push(TramoAporteFifo {
            pago_aporte_id: pago_id,
            monto_remanente_cts: remanente,
            fecha_precio_aplicado: fecha_precio,
            precio_sin_iva_cts: precio_sin,
            precio_con_iva_cts: precio_con,
        });
    }

    let resultado = consumir_aportes_fifo(cantidad_m, &tramos)?;
    for imp in &resultado.imputaciones {
        sqlx::query(
            "UPDATE pagos_aportes
             SET monto_remanente_cts = ?1
             WHERE id = ?2",
        )
        .bind(imp.nuevo_remanente_cts)
        .bind(imp.pago_aporte_id)
        .execute(&mut **tx)
        .await?;

        sqlx::query(
            "INSERT INTO imputaciones_aportes (
                 pago_aporte_id, acopio_id, entrega_id, monto_imputado_cts,
                 fecha_precio_aplicado, precio_apl_sin_iva_cts, precio_apl_con_iva_cts,
                 estado, creado_en
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 'ACTIVA', ?8)",
        )
        .bind(imp.pago_aporte_id)
        .bind(acopio_id)
        .bind(entrega_id)
        .bind(imp.monto_imputado_cts)
        .bind(&imp.fecha_precio_aplicado)
        .bind(imp.precio_apl_sin_iva_cts)
        .bind(imp.precio_apl_con_iva_cts)
        .bind(fecha_operacion)
        .execute(&mut **tx)
        .await?;
    }

    Ok(resultado)
}

pub(crate) async fn calcular_saldos_obra_tx(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
) -> Result<pedemonte_domain::ResumenSaldosObra, ApiError> {
    let pagos: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_total_cts), 0)
         FROM pagos_aportes
         WHERE obra_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let acopios: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(CAST(ROUND(cantidad_comprometida_m * precio_apl_con_iva_cts / 1000.0) AS INTEGER)), 0)
         FROM acopios
         WHERE obra_id = ?1 AND estado IN ('VIGENTE', 'COMPLETADO')",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let imputaciones_entrega: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(i.monto_imputado_cts), 0)
         FROM imputaciones_aportes i
         INNER JOIN entregas e ON e.id = i.entrega_id
         WHERE e.obra_id = ?1
           AND i.estado = 'ACTIVA'
           AND i.entrega_id IS NOT NULL
           AND i.acopio_id IS NULL",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let directas: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(CAST(ROUND(cantidad_m * precio_apl_con_iva_cts / 1000.0) AS INTEGER)), 0)
         FROM entregas_directas
         WHERE obra_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let ajustes_acopios: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_cts), 0)
         FROM movimientos
         WHERE obra_id = ?1
           AND tipo = 'AJUSTE'
           AND ref_entidad = 'obras'
           AND estado = 'ACTIVO'",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let ajustes_directas: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_cts), 0)
         FROM movimientos
         WHERE obra_id = ?1
           AND tipo = 'AJUSTE'
           AND ref_entidad = 'entregas_directas'
           AND estado = 'ACTIVO'",
    )
    .bind(obra_id)
    .fetch_one(&mut **tx)
    .await?;

    let pagos_ajustados = pagos
        .checked_add(ajustes_acopios)
        .ok_or(DomainError::DesbordamientoAritmetico)?;
    let comprometido = acopios
        .checked_add(imputaciones_entrega)
        .ok_or(DomainError::DesbordamientoAritmetico)?;
    let directas_ajustadas = directas
        .checked_add(ajustes_directas)
        .ok_or(DomainError::DesbordamientoAritmetico)?;

    calcular_saldos_obra(pagos_ajustados, comprometido, directas_ajustadas).map_err(ApiError::from)
}

pub async fn calcular_saldos_obra_pool(
    pool: &SqlitePool,
    obra_id: i64,
) -> Result<pedemonte_domain::ResumenSaldosObra, ApiError> {
    let pagos: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_total_cts), 0)
         FROM pagos_aportes
         WHERE obra_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let acopios: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(CAST(ROUND(cantidad_comprometida_m * precio_apl_con_iva_cts / 1000.0) AS INTEGER)), 0)
         FROM acopios
         WHERE obra_id = ?1 AND estado IN ('VIGENTE', 'COMPLETADO')",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let imputaciones_entrega: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(i.monto_imputado_cts), 0)
         FROM imputaciones_aportes i
         INNER JOIN entregas e ON e.id = i.entrega_id
         WHERE e.obra_id = ?1
           AND i.estado = 'ACTIVA'
           AND i.entrega_id IS NOT NULL
           AND i.acopio_id IS NULL",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let directas: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(CAST(ROUND(cantidad_m * precio_apl_con_iva_cts / 1000.0) AS INTEGER)), 0)
         FROM entregas_directas
         WHERE obra_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let ajustes_acopios: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_cts), 0)
         FROM movimientos
         WHERE obra_id = ?1
           AND tipo = 'AJUSTE'
           AND ref_entidad = 'obras'
           AND estado = 'ACTIVO'",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let ajustes_directas: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_cts), 0)
         FROM movimientos
         WHERE obra_id = ?1
           AND tipo = 'AJUSTE'
           AND ref_entidad = 'entregas_directas'
           AND estado = 'ACTIVO'",
    )
    .bind(obra_id)
    .fetch_one(pool)
    .await?;

    let pagos_ajustados = pagos
        .checked_add(ajustes_acopios)
        .ok_or(DomainError::DesbordamientoAritmetico)?;
    let comprometido = acopios
        .checked_add(imputaciones_entrega)
        .ok_or(DomainError::DesbordamientoAritmetico)?;
    let directas_ajustadas = directas
        .checked_add(ajustes_directas)
        .ok_or(DomainError::DesbordamientoAritmetico)?;

    calcular_saldos_obra(pagos_ajustados, comprometido, directas_ajustadas).map_err(ApiError::from)
}

pub(crate) fn normalizar_opcional(valor: Option<&str>) -> Option<String> {
    valor
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
}

pub(crate) fn normalizar_equipo(equipo: Option<&str>) -> String {
    equipo
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("equipo-desconocido")
        .to_owned()
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ObraConDeudaItem {
    pub obra_id: i64,
    pub obra_nombre: String,
    pub cliente_id: i64,
    pub cliente_nombre: String,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
    pub deuda_total_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, FromRow)]
pub struct AcopioAntiguoItem {
    pub acopio_id: i64,
    pub obra_id: i64,
    pub obra_nombre: String,
    pub cliente_id: i64,
    pub cliente_nombre: String,
    pub producto_descripcion: String,
    pub cantidad_pendiente_m: i64,
    pub fecha_ultima_actividad: String,
    pub dias_sin_retiro: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AlertasInicioResponse {
    pub obras_con_deuda: Vec<ObraConDeudaItem>,
    pub acopios_antiguos: Vec<AcopioAntiguoItem>,
}

/// Calcula en SQL las obras con saldo negativo o entregas directas pendientes y los acopios vigentes sin retiros hace más de 90 días.
pub async fn obtener_alertas_inicio(
    State(state): State<AppState>,
) -> Result<Json<AlertasInicioResponse>, ApiError> {
    let pool = &state.pool();

    let obras: Vec<(i64, String, i64, String)> = sqlx::query_as(
        "SELECT
             o.id, o.nombre, c.id,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre
         FROM obras o
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE o.estado != 'INACTIVA'",
    )
    .fetch_all(pool)
    .await?;

    let mut obras_con_deuda = Vec::new();
    for (obra_id, obra_nombre, cliente_id, cliente_nombre) in obras {
        let saldos = calcular_saldos_obra_pool(pool, obra_id).await?;
        let deuda_acopios = if saldos.saldo_acopios_cts < 0 {
            -saldos.saldo_acopios_cts
        } else {
            0
        };
        let deuda_directa = saldos.saldo_entregas_directas_cts.max(0);
        let deuda_total_cts = deuda_acopios.saturating_add(deuda_directa);
        if deuda_total_cts > 0 {
            obras_con_deuda.push(ObraConDeudaItem {
                obra_id,
                obra_nombre,
                cliente_id,
                cliente_nombre,
                saldo_acopios_cts: saldos.saldo_acopios_cts,
                saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
                deuda_total_cts,
            });
        }
    }
    obras_con_deuda.sort_by_key(|item| std::cmp::Reverse(item.deuda_total_cts));
    obras_con_deuda.truncate(8);

    let acopios_antiguos: Vec<AcopioAntiguoItem> = sqlx::query_as(
        "SELECT
             acopio_id, obra_id, obra_nombre, cliente_id, cliente_nombre,
             producto_descripcion, cantidad_pendiente_m, fecha_ultima_actividad, dias_sin_retiro
         FROM (
             SELECT
                 a.id AS acopio_id,
                 o.id AS obra_id,
                 o.nombre AS obra_nombre,
                 c.id AS cliente_id,
                 CASE
                     WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                     ELSE c.apellido || ', ' || c.nombre_razon_social
                 END AS cliente_nombre,
                 p.descripcion AS producto_descripcion,
                 (a.cantidad_comprometida_m - a.cantidad_entregada_m) AS cantidad_pendiente_m,
                 COALESCE(
                     (
                         SELECT MAX(e.fecha_entrega)
                         FROM detalles_entrega d
                         INNER JOIN entregas e ON e.id = d.entrega_id
                         WHERE d.acopio_id = a.id AND d.estado = 'CONFIRMADO'
                     ),
                     a.fecha
                 ) AS fecha_ultima_actividad,
                 CAST(
                     julianday('now') - julianday(COALESCE(
                         (
                             SELECT MAX(e.fecha_entrega)
                             FROM detalles_entrega d
                             INNER JOIN entregas e ON e.id = d.entrega_id
                             WHERE d.acopio_id = a.id AND d.estado = 'CONFIRMADO'
                         ),
                         a.fecha
                     )) AS INTEGER
                 ) AS dias_sin_retiro
             FROM acopios a
             INNER JOIN obras o ON o.id = a.obra_id
             INNER JOIN clientes c ON c.id = o.cliente_id
             INNER JOIN productos p ON p.id = a.producto_id
             WHERE a.estado = 'VIGENTE'
               AND (a.cantidad_comprometida_m - a.cantidad_entregada_m) > 0
         )
         WHERE dias_sin_retiro >= 90
         ORDER BY dias_sin_retiro DESC, acopio_id ASC
         LIMIT 8",
    )
    .fetch_all(pool)
    .await?;

    Ok(Json(AlertasInicioResponse {
        obras_con_deuda,
        acopios_antiguos,
    }))
}
