use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use pedemonte_domain::{
    AccionCorreccion, Cents, CuentaAjuste, DomainError, MedioPago, MilliQty, calcular_item_acopio,
    calcular_valor_devolucion_acopio, es_precio_comodin, validar_campo_obligatorio, validar_motivo,
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{FromRow, QueryBuilder, Sqlite, Transaction};

use crate::economia::{
    calcular_saldos_obra_tx, normalizar_equipo, normalizar_opcional, verificar_obra_existe,
};
use crate::entregas::PaginaRespuesta;
use crate::error::ApiError;
use crate::http::AppState;

const DEFAULT_PAGE: u32 = 1;
const DEFAULT_PAGE_SIZE: u32 = 20;
const MAX_PAGE_SIZE: u32 = 100;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RegistroCorreccionResponse {
    pub id: i64,
    pub movimiento_id: Option<i64>,
    pub entidad: String,
    pub entidad_id: i64,
    pub accion: AccionCorreccion,
    pub motivo: String,
    pub valor_anterior: String,
    pub valor_nuevo: String,
    pub fecha_hora: String,
    pub equipo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoCorreccion {
    pub registro_correccion: RegistroCorreccionResponse,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoDevolucion {
    pub registro_correccion: RegistroCorreccionResponse,
    pub valor_devuelto_cts: i64,
    pub nuevo_estado_acopio: String,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoCambio {
    pub registro_correccion: RegistroCorreccionResponse,
    pub valor_devuelto_cts: i64,
    pub nuevo_acopio_id: i64,
    pub valor_nuevo_acopio_cts: i64,
    pub nuevo_estado_acopio_origen: String,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EditarPagoRequest {
    pub monto_total_cts: i64,
    pub fecha_pago: String,
    pub medio_pago: String,
    pub numero_recibo: Option<String>,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EditarAcopioRequest {
    pub cantidad_comprometida_m: i64,
    pub descuento_bps: Option<u16>,
    pub precio_especial_sin_iva_cts: Option<i64>,
    pub precio_especial_con_iva_cts: Option<i64>,
    pub fecha: String,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EditarEntregaRequest {
    pub fecha_entrega: String,
    pub retirador_nombre: String,
    pub retirador_dni: String,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RegistrarAjusteRequest {
    pub cuenta: String,
    pub monto_cts: i64,
    pub fecha: String,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MotivoOperacionRequest {
    pub motivo: String,
    pub fecha: Option<String>,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct DevolucionAcopioRequest {
    pub cantidad_m: i64,
    pub fecha: String,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CambioAcopioRequest {
    pub cantidad_devuelta_m: i64,
    pub producto_reemplazo_id: i64,
    pub cantidad_reemplazo_m: i64,
    pub descuento_bps: Option<u16>,
    pub precio_especial_sin_iva_cts: Option<i64>,
    pub precio_especial_con_iva_cts: Option<i64>,
    pub fecha: String,
    pub observaciones: Option<String>,
    pub motivo: String,
    pub equipo: Option<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct CorreccionesQuery {
    pub entidad: Option<String>,
    pub entidad_id: Option<i64>,
    pub accion: Option<String>,
    pub fecha_desde: Option<String>,
    pub fecha_hasta: Option<String>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(FromRow)]
struct RegistroCorreccionRow {
    id: i64,
    movimiento_id: Option<i64>,
    entidad: String,
    entidad_id: i64,
    accion: String,
    motivo: String,
    valor_anterior: String,
    valor_nuevo: String,
    fecha_hora: String,
    equipo: String,
}

impl TryFrom<RegistroCorreccionRow> for RegistroCorreccionResponse {
    type Error = DomainError;

    fn try_from(row: RegistroCorreccionRow) -> Result<Self, Self::Error> {
        Ok(Self {
            id: row.id,
            movimiento_id: row.movimiento_id,
            entidad: row.entidad,
            entidad_id: row.entidad_id,
            accion: AccionCorreccion::try_from(row.accion.as_str())?,
            motivo: row.motivo,
            valor_anterior: row.valor_anterior,
            valor_nuevo: row.valor_nuevo,
            fecha_hora: row.fecha_hora,
            equipo: row.equipo,
        })
    }
}

#[derive(FromRow)]
struct PagoActualRow {
    obra_id: i64,
    monto_total_cts: i64,
    monto_remanente_cts: i64,
    fecha_pago: String,
    medio_pago: String,
    numero_recibo: Option<String>,
    estado: String,
    observaciones: Option<String>,
}

#[derive(FromRow)]
struct AcopioActualRow {
    obra_id: i64,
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
}

#[derive(FromRow)]
struct EntregaActualRow {
    obra_id: i64,
    fecha_entrega: String,
    retirador_nombre: String,
    retirador_dni: String,
    estado: String,
    observaciones: Option<String>,
}

#[derive(FromRow)]
struct EntregaDirectaActualRow {
    obra_id: i64,
    entrega_id: i64,
    producto_id: i64,
    cantidad_m: i64,
    precio_apl_con_iva_cts: i64,
    origen: String,
    estado: String,
}

#[derive(FromRow)]
struct MovimientoAjusteRow {
    obra_id: i64,
    ref_entidad: String,
    monto_cts: Option<i64>,
    detalle: String,
    fecha: String,
    estado: String,
}

#[derive(Clone, Copy)]
enum ModoBaja {
    Anulacion,
    Reversion,
}

impl ModoBaja {
    const fn estado_operacion(self) -> &'static str {
        match self {
            Self::Anulacion => "ANULADO",
            Self::Reversion => "REVERTIDO",
        }
    }

    const fn tipo_movimiento(self) -> &'static str {
        match self {
            Self::Anulacion => "ANULACION",
            Self::Reversion => "REVERSION",
        }
    }

    const fn accion(self) -> AccionCorreccion {
        match self {
            Self::Anulacion => AccionCorreccion::Anulacion,
            Self::Reversion => AccionCorreccion::Reversion,
        }
    }

    const fn etiqueta(self) -> &'static str {
        match self {
            Self::Anulacion => "Anulación",
            Self::Reversion => "Reversión",
        }
    }
}

pub async fn editar_pago(
    State(state): State<AppState>,
    Path(pago_id): Path<i64>,
    Json(req): Json<EditarPagoRequest>,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    if req.monto_total_cts <= 0 {
        return Err(DomainError::MontoInvalido.into());
    }
    let fecha_pago = validar_campo_obligatorio("fecha_pago", &req.fecha_pago)?.to_owned();
    let medio_pago = MedioPago::try_from(req.medio_pago.as_str())?;
    let numero_recibo = normalizar_opcional(req.numero_recibo.as_deref());
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let actual: Option<PagoActualRow> = sqlx::query_as(
        "SELECT obra_id, monto_total_cts, monto_remanente_cts, fecha_pago,
                medio_pago, numero_recibo, estado, observaciones
         FROM pagos_aportes
         WHERE id = ?1",
    )
    .bind(pago_id)
    .fetch_optional(&mut *tx)
    .await?;

    let actual = actual.ok_or(DomainError::OperacionNoEncontrada("pagos_aportes", pago_id))?;
    if actual.estado != "CONFIRMADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El pago #{pago_id} está en estado {} y no puede editarse",
            actual.estado
        ))
        .into());
    }

    let ya_imputado: i64 = sqlx::query_scalar(
        "SELECT COALESCE(SUM(monto_imputado_cts), 0)
         FROM imputaciones_aportes
         WHERE pago_aporte_id = ?1 AND estado = 'ACTIVA'",
    )
    .bind(pago_id)
    .fetch_one(&mut *tx)
    .await?;

    if req.monto_total_cts < ya_imputado {
        return Err(DomainError::OperacionNoModificable(format!(
            "El nuevo monto no puede ser menor al importe ya imputado ({ya_imputado} centavos)"
        ))
        .into());
    }

    let nuevo_remanente = req
        .monto_total_cts
        .checked_sub(ya_imputado)
        .ok_or(DomainError::DesbordamientoAritmetico)?;

    sqlx::query(
        "UPDATE pagos_aportes
         SET monto_total_cts = ?1,
             monto_remanente_cts = ?2,
             fecha_pago = ?3,
             medio_pago = ?4,
             numero_recibo = ?5,
             observaciones = ?6
         WHERE id = ?7",
    )
    .bind(req.monto_total_cts)
    .bind(nuevo_remanente)
    .bind(&fecha_pago)
    .bind(medio_pago.as_str())
    .bind(numero_recibo.as_deref())
    .bind(observaciones.as_deref())
    .bind(pago_id)
    .execute(&mut *tx)
    .await?;

    let detalle_mov = match numero_recibo.as_deref() {
        Some(rec) => format!("Pago ({}) - Recibo {rec}", medio_pago.as_str()),
        None => format!("Pago ({})", medio_pago.as_str()),
    };
    sqlx::query(
        "UPDATE movimientos
         SET monto_cts = ?1, detalle = ?2, observaciones = ?3, fecha = ?4
         WHERE ref_entidad = 'pagos_aportes' AND ref_id = ?5 AND tipo = 'PAGO' AND estado = 'ACTIVO'",
    )
    .bind(req.monto_total_cts)
    .bind(&detalle_mov)
    .bind(observaciones.as_deref())
    .bind(&fecha_pago)
    .bind(pago_id)
    .execute(&mut *tx)
    .await?;

    let mov_id: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM movimientos
         WHERE ref_entidad = 'pagos_aportes' AND ref_id = ?1 AND tipo = 'PAGO'
         ORDER BY id DESC LIMIT 1",
    )
    .bind(pago_id)
    .fetch_optional(&mut *tx)
    .await?;

    let valor_anterior = json!({
        "monto_total_cts": actual.monto_total_cts,
        "monto_remanente_cts": actual.monto_remanente_cts,
        "fecha_pago": actual.fecha_pago,
        "medio_pago": actual.medio_pago,
        "numero_recibo": actual.numero_recibo,
        "observaciones": actual.observaciones,
    })
    .to_string();

    let valor_nuevo = json!({
        "monto_total_cts": req.monto_total_cts,
        "monto_remanente_cts": nuevo_remanente,
        "fecha_pago": fecha_pago,
        "medio_pago": medio_pago.as_str(),
        "numero_recibo": numero_recibo,
        "observaciones": observaciones,
    })
    .to_string();

    let registro = insertar_correccion_tx(
        &mut tx,
        mov_id,
        "pagos_aportes",
        pago_id,
        AccionCorreccion::Edicion,
        &motivo,
        &valor_anterior,
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, actual.obra_id).await?;
    tx.commit().await?;

    Ok(Json(ResultadoCorreccion {
        registro_correccion: registro,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
    }))
}

pub async fn editar_acopio(
    State(state): State<AppState>,
    Path(acopio_id): Path<i64>,
    Json(req): Json<EditarAcopioRequest>,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let fecha = validar_campo_obligatorio("fecha", &req.fecha)?.to_owned();
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let actual: Option<AcopioActualRow> = sqlx::query_as(
        "SELECT obra_id, cantidad_comprometida_m, cantidad_entregada_m,
                precio_ref_sin_iva_cts, precio_ref_con_iva_cts, descuento_bps,
                precio_apl_sin_iva_cts, precio_apl_con_iva_cts, fecha, estado, observaciones
         FROM acopios
         WHERE id = ?1",
    )
    .bind(acopio_id)
    .fetch_optional(&mut *tx)
    .await?;

    let actual = actual.ok_or(DomainError::AcopioNoEncontrado(acopio_id))?;
    if actual.estado == "ANULADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El acopio #{acopio_id} está anulado y no puede editarse"
        ))
        .into());
    }

    if req.cantidad_comprometida_m < actual.cantidad_entregada_m {
        return Err(DomainError::OperacionNoModificable(format!(
            "La cantidad comprometida no puede ser menor a la ya entregada ({})",
            actual.cantidad_entregada_m
        ))
        .into());
    }

    let calc = calcular_item_acopio(
        req.cantidad_comprometida_m,
        actual.precio_ref_sin_iva_cts,
        actual.precio_ref_con_iva_cts,
        req.descuento_bps,
        req.precio_especial_sin_iva_cts,
        req.precio_especial_con_iva_cts,
    )?;

    let nuevo_estado = if calc.cantidad_m.get() == actual.cantidad_entregada_m {
        "COMPLETADO"
    } else {
        "VIGENTE"
    };

    sqlx::query(
        "UPDATE acopios
         SET cantidad_comprometida_m = ?1,
             descuento_bps = ?2,
             precio_apl_sin_iva_cts = ?3,
             precio_apl_con_iva_cts = ?4,
             fecha = ?5,
             estado = ?6,
             observaciones = ?7
         WHERE id = ?8",
    )
    .bind(calc.cantidad_m.get())
    .bind(i64::from(calc.descuento_bps.get()))
    .bind(calc.precio_apl_sin_iva_cts.get())
    .bind(calc.precio_apl_con_iva_cts.get())
    .bind(&fecha)
    .bind(nuevo_estado)
    .bind(observaciones.as_deref())
    .bind(acopio_id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        "UPDATE movimientos
         SET monto_cts = ?1, observaciones = ?2, fecha = ?3
         WHERE ref_entidad = 'acopios' AND ref_id = ?4 AND tipo = 'ACOPIO' AND estado = 'ACTIVO'",
    )
    .bind(calc.subtotal_con_iva_cts.get())
    .bind(observaciones.as_deref())
    .bind(&fecha)
    .bind(acopio_id)
    .execute(&mut *tx)
    .await?;

    let mov_id: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM movimientos
         WHERE ref_entidad = 'acopios' AND ref_id = ?1 AND tipo = 'ACOPIO'
         ORDER BY id DESC LIMIT 1",
    )
    .bind(acopio_id)
    .fetch_optional(&mut *tx)
    .await?;

    let valor_anterior = json!({
        "cantidad_comprometida_m": actual.cantidad_comprometida_m,
        "descuento_bps": actual.descuento_bps,
        "precio_apl_sin_iva_cts": actual.precio_apl_sin_iva_cts,
        "precio_apl_con_iva_cts": actual.precio_apl_con_iva_cts,
        "fecha": actual.fecha,
        "estado": actual.estado,
        "observaciones": actual.observaciones,
    })
    .to_string();

    let valor_nuevo = json!({
        "cantidad_comprometida_m": calc.cantidad_m.get(),
        "descuento_bps": calc.descuento_bps.get(),
        "precio_apl_sin_iva_cts": calc.precio_apl_sin_iva_cts.get(),
        "precio_apl_con_iva_cts": calc.precio_apl_con_iva_cts.get(),
        "fecha": fecha,
        "estado": nuevo_estado,
        "observaciones": observaciones,
    })
    .to_string();

    let registro = insertar_correccion_tx(
        &mut tx,
        mov_id,
        "acopios",
        acopio_id,
        AccionCorreccion::Edicion,
        &motivo,
        &valor_anterior,
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, actual.obra_id).await?;
    tx.commit().await?;

    Ok(Json(ResultadoCorreccion {
        registro_correccion: registro,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
    }))
}

pub async fn editar_entrega(
    State(state): State<AppState>,
    Path(entrega_id): Path<i64>,
    Json(req): Json<EditarEntregaRequest>,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let fecha_entrega = validar_campo_obligatorio("fecha_entrega", &req.fecha_entrega)?.to_owned();
    let retirador_nombre =
        validar_campo_obligatorio("retirador_nombre", &req.retirador_nombre)?.to_owned();
    let retirador_dni = validar_campo_obligatorio("retirador_dni", &req.retirador_dni)?.to_owned();
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let actual: Option<EntregaActualRow> = sqlx::query_as(
        "SELECT obra_id, fecha_entrega, retirador_nombre, retirador_dni, estado, observaciones
         FROM entregas
         WHERE id = ?1",
    )
    .bind(entrega_id)
    .fetch_optional(&mut *tx)
    .await?;

    let actual = actual.ok_or(DomainError::EntregaNoEncontrada(entrega_id))?;
    if actual.estado != "CONFIRMADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "La entrega #{entrega_id} está en estado {} y no puede editarse",
            actual.estado
        ))
        .into());
    }

    sqlx::query(
        "UPDATE entregas
         SET fecha_entrega = ?1,
             retirador_nombre = ?2,
             retirador_dni = ?3,
             observaciones = ?4
         WHERE id = ?5",
    )
    .bind(&fecha_entrega)
    .bind(&retirador_nombre)
    .bind(&retirador_dni)
    .bind(observaciones.as_deref())
    .bind(entrega_id)
    .execute(&mut *tx)
    .await?;

    sqlx::query(
        "UPDATE movimientos
         SET fecha = ?1, observaciones = ?2
         WHERE ref_entidad = 'entregas' AND ref_id = ?3 AND tipo = 'ENTREGA' AND estado = 'ACTIVO'",
    )
    .bind(&fecha_entrega)
    .bind(observaciones.as_deref())
    .bind(entrega_id)
    .execute(&mut *tx)
    .await?;

    let mov_id: Option<i64> = sqlx::query_scalar(
        "SELECT id FROM movimientos
         WHERE ref_entidad = 'entregas' AND ref_id = ?1 AND tipo = 'ENTREGA'
         ORDER BY id DESC LIMIT 1",
    )
    .bind(entrega_id)
    .fetch_optional(&mut *tx)
    .await?;

    let valor_anterior = json!({
        "fecha_entrega": actual.fecha_entrega,
        "retirador_nombre": actual.retirador_nombre,
        "retirador_dni": actual.retirador_dni,
        "observaciones": actual.observaciones,
    })
    .to_string();

    let valor_nuevo = json!({
        "fecha_entrega": fecha_entrega,
        "retirador_nombre": retirador_nombre,
        "retirador_dni": retirador_dni,
        "observaciones": observaciones,
    })
    .to_string();

    let registro = insertar_correccion_tx(
        &mut tx,
        mov_id,
        "entregas",
        entrega_id,
        AccionCorreccion::Edicion,
        &motivo,
        &valor_anterior,
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, actual.obra_id).await?;
    tx.commit().await?;

    Ok(Json(ResultadoCorreccion {
        registro_correccion: registro,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
    }))
}

pub async fn registrar_ajuste_manual(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
    Json(req): Json<RegistrarAjusteRequest>,
) -> Result<(StatusCode, Json<ResultadoCorreccion>), ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let cuenta = CuentaAjuste::try_from(req.cuenta.as_str())?;
    if req.monto_cts == 0 {
        return Err(DomainError::AjusteMontoCero.into());
    }
    let fecha = validar_campo_obligatorio("fecha", &req.fecha)?.to_owned();
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    verificar_obra_existe(&mut tx, obra_id).await?;

    let ref_entidad = match cuenta {
        CuentaAjuste::Acopios => "obras",
        CuentaAjuste::EntregasDirectas => "entregas_directas",
    };
    let detalle = format!("Ajuste manual ({}): {motivo}", cuenta.as_str());

    let res_mov = sqlx::query(
        "INSERT INTO movimientos (
             obra_id, tipo, ref_entidad, ref_id, monto_cts, detalle, observaciones, fecha, estado, equipo
         ) VALUES (?1, 'AJUSTE', ?2, ?3, ?4, ?5, ?6, ?7, 'ACTIVO', ?8)",
    )
    .bind(obra_id)
    .bind(ref_entidad)
    .bind(obra_id)
    .bind(req.monto_cts)
    .bind(&detalle)
    .bind(observaciones.as_deref())
    .bind(&fecha)
    .bind(&equipo)
    .execute(&mut *tx)
    .await?;

    let mov_id = res_mov.last_insert_rowid();
    let valor_nuevo = json!({
        "cuenta": cuenta.as_str(),
        "monto_cts": req.monto_cts,
        "fecha": fecha,
        "observaciones": observaciones,
    })
    .to_string();

    let registro = insertar_correccion_tx(
        &mut tx,
        Some(mov_id),
        "movimientos",
        mov_id,
        AccionCorreccion::Ajuste,
        &motivo,
        "{}",
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(ResultadoCorreccion {
            registro_correccion: registro,
            saldo_acopios_cts: saldos.saldo_acopios_cts,
            saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
        }),
    ))
}

pub async fn anular_operacion(
    State(state): State<AppState>,
    Path((entidad, id)): Path<(String, i64)>,
    Json(req): Json<MotivoOperacionRequest>,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    ejecutar_baja_operacion(state, &entidad, id, req, ModoBaja::Anulacion).await
}

pub async fn revertir_operacion(
    State(state): State<AppState>,
    Path((entidad, id)): Path<(String, i64)>,
    Json(req): Json<MotivoOperacionRequest>,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    ejecutar_baja_operacion(state, &entidad, id, req, ModoBaja::Reversion).await
}

async fn ejecutar_baja_operacion(
    state: AppState,
    entidad_raw: &str,
    id: i64,
    req: MotivoOperacionRequest,
    modo: ModoBaja,
) -> Result<Json<ResultadoCorreccion>, ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let equipo = normalizar_equipo(req.equipo.as_deref());
    let fecha_override = normalizar_opcional(req.fecha.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let fecha = match fecha_override {
        Some(f) => f,
        None => {
            sqlx::query_scalar("SELECT strftime('%Y-%m-%d', 'now')")
                .fetch_one(&mut *tx)
                .await?
        }
    };

    let (obra_id, registro) = match entidad_raw.trim().to_ascii_lowercase().as_str() {
        "pagos" | "pagos_aportes" => {
            baja_pago_tx(&mut tx, id, &motivo, &fecha, &equipo, modo).await?
        }
        "acopios" => baja_acopio_tx(&mut tx, id, &motivo, &fecha, &equipo, modo).await?,
        "entregas" => baja_entrega_tx(&mut tx, id, &motivo, &fecha, &equipo, modo).await?,
        "entregas_directas" => {
            baja_entrega_directa_tx(&mut tx, id, &motivo, &fecha, &equipo, modo).await?
        }
        "ajustes" | "movimientos" => {
            baja_ajuste_tx(&mut tx, id, &motivo, &fecha, &equipo, modo).await?
        }
        _ => return Err(DomainError::OperacionNoEncontrada("desconocida", id).into()),
    };

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok(Json(ResultadoCorreccion {
        registro_correccion: registro,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
    }))
}

async fn baja_pago_tx(
    tx: &mut Transaction<'_, Sqlite>,
    pago_id: i64,
    motivo: &str,
    fecha: &str,
    equipo: &str,
    modo: ModoBaja,
) -> Result<(i64, RegistroCorreccionResponse), ApiError> {
    let actual: Option<PagoActualRow> = sqlx::query_as(
        "SELECT obra_id, monto_total_cts, monto_remanente_cts, fecha_pago,
                medio_pago, numero_recibo, estado, observaciones
         FROM pagos_aportes
         WHERE id = ?1",
    )
    .bind(pago_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::OperacionNoEncontrada("pagos_aportes", pago_id))?;
    if actual.estado != "CONFIRMADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El pago #{pago_id} ya está en estado {}",
            actual.estado
        ))
        .into());
    }

    sqlx::query(
        "UPDATE pagos_aportes
         SET estado = ?1, monto_remanente_cts = 0
         WHERE id = ?2",
    )
    .bind(modo.estado_operacion())
    .bind(pago_id)
    .execute(&mut **tx)
    .await?;

    sqlx::query(
        "UPDATE imputaciones_aportes
         SET estado = 'REVERTIDA'
         WHERE pago_aporte_id = ?1 AND estado = 'ACTIVA'",
    )
    .bind(pago_id)
    .execute(&mut **tx)
    .await?;

    sqlx::query(
        "UPDATE movimientos
         SET estado = ?1
         WHERE ref_entidad = 'pagos_aportes' AND ref_id = ?2 AND tipo = 'PAGO' AND estado = 'ACTIVO'",
    )
    .bind(modo.estado_operacion())
    .bind(pago_id)
    .execute(&mut **tx)
    .await?;

    let mov_comp_id = insertar_movimiento_tx(
        tx,
        actual.obra_id,
        modo.tipo_movimiento(),
        "pagos_aportes",
        pago_id,
        Some(-actual.monto_total_cts),
        &format!("{} de pago #{pago_id}", modo.etiqueta()),
        Some(motivo),
        fecha,
        equipo,
    )
    .await?;

    let valor_anterior = json!({
        "estado": actual.estado,
        "monto_total_cts": actual.monto_total_cts,
        "monto_remanente_cts": actual.monto_remanente_cts,
    })
    .to_string();
    let valor_nuevo = json!({
        "estado": modo.estado_operacion(),
        "monto_remanente_cts": 0,
    })
    .to_string();

    let reg = insertar_correccion_tx(
        tx,
        Some(mov_comp_id),
        "pagos_aportes",
        pago_id,
        modo.accion(),
        motivo,
        &valor_anterior,
        &valor_nuevo,
        equipo,
    )
    .await?;
    Ok((actual.obra_id, reg))
}

async fn baja_acopio_tx(
    tx: &mut Transaction<'_, Sqlite>,
    acopio_id: i64,
    motivo: &str,
    fecha: &str,
    equipo: &str,
    modo: ModoBaja,
) -> Result<(i64, RegistroCorreccionResponse), ApiError> {
    let actual: Option<AcopioActualRow> = sqlx::query_as(
        "SELECT obra_id, cantidad_comprometida_m, cantidad_entregada_m,
                precio_ref_sin_iva_cts, precio_ref_con_iva_cts, descuento_bps,
                precio_apl_sin_iva_cts, precio_apl_con_iva_cts, fecha, estado, observaciones
         FROM acopios
         WHERE id = ?1",
    )
    .bind(acopio_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::AcopioNoEncontrado(acopio_id))?;
    if actual.estado == "ANULADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El acopio #{acopio_id} ya se encuentra anulado"
        ))
        .into());
    }

    let entregas_activas: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM detalles_entrega
         WHERE acopio_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(acopio_id)
    .fetch_one(&mut **tx)
    .await?;
    if entregas_activas > 0 {
        return Err(DomainError::OperacionNoModificable(format!(
            "El acopio #{acopio_id} tiene {entregas_activas} entrega(s) activa(s); anule o revierta las entregas primero"
        ))
        .into());
    }

    // acopios.estado solo admite ('VIGENTE', 'COMPLETADO', 'ANULADO').
    sqlx::query("UPDATE acopios SET estado = 'ANULADO' WHERE id = ?1")
        .bind(acopio_id)
        .execute(&mut **tx)
        .await?;

    revertir_imputaciones_de_acopio_tx(tx, acopio_id).await?;

    sqlx::query(
        "UPDATE movimientos
         SET estado = ?1
         WHERE ref_entidad = 'acopios' AND ref_id = ?2 AND tipo = 'ACOPIO' AND estado = 'ACTIVO'",
    )
    .bind(modo.estado_operacion())
    .bind(acopio_id)
    .execute(&mut **tx)
    .await?;

    let subtotal = Cents::from_qty_and_unit_price(
        MilliQty::new(actual.cantidad_comprometida_m)?,
        Cents::new(actual.precio_apl_con_iva_cts),
    )?
    .get();
    let mov_comp_id = insertar_movimiento_tx(
        tx,
        actual.obra_id,
        modo.tipo_movimiento(),
        "acopios",
        acopio_id,
        Some(-subtotal),
        &format!("{} de acopio #{acopio_id}", modo.etiqueta()),
        Some(motivo),
        fecha,
        equipo,
    )
    .await?;

    let valor_anterior = json!({
        "estado": actual.estado,
        "cantidad_comprometida_m": actual.cantidad_comprometida_m,
        "precio_apl_con_iva_cts": actual.precio_apl_con_iva_cts,
    })
    .to_string();
    let valor_nuevo = json!({
        "estado": "ANULADO",
    })
    .to_string();

    let reg = insertar_correccion_tx(
        tx,
        Some(mov_comp_id),
        "acopios",
        acopio_id,
        modo.accion(),
        motivo,
        &valor_anterior,
        &valor_nuevo,
        equipo,
    )
    .await?;
    Ok((actual.obra_id, reg))
}

async fn baja_entrega_tx(
    tx: &mut Transaction<'_, Sqlite>,
    entrega_id: i64,
    motivo: &str,
    fecha: &str,
    equipo: &str,
    modo: ModoBaja,
) -> Result<(i64, RegistroCorreccionResponse), ApiError> {
    let actual: Option<EntregaActualRow> = sqlx::query_as(
        "SELECT obra_id, fecha_entrega, retirador_nombre, retirador_dni, estado, observaciones
         FROM entregas
         WHERE id = ?1",
    )
    .bind(entrega_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::EntregaNoEncontrada(entrega_id))?;
    if actual.estado != "CONFIRMADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "La entrega #{entrega_id} ya está en estado {}",
            actual.estado
        ))
        .into());
    }

    let detalles: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT acopio_id, cantidad_m
         FROM detalles_entrega
         WHERE entrega_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(entrega_id)
    .fetch_all(&mut **tx)
    .await?;

    sqlx::query(
        "UPDATE detalles_entrega SET estado = ?1 WHERE entrega_id = ?2 AND estado = 'CONFIRMADO'",
    )
    .bind(modo.estado_operacion())
    .bind(entrega_id)
    .execute(&mut **tx)
    .await?;

    for (acopio_id, cantidad_m) in &detalles {
        let ac_row: Option<(i64, i64, String)> = sqlx::query_as(
            "SELECT cantidad_comprometida_m, cantidad_entregada_m, estado
             FROM acopios
             WHERE id = ?1",
        )
        .bind(acopio_id)
        .fetch_optional(&mut **tx)
        .await?;
        if let Some((comprometida, entregada, estado)) = ac_row {
            let nueva_entregada = (entregada - cantidad_m).max(0);
            let nuevo_estado = if estado == "COMPLETADO" && nueva_entregada < comprometida {
                "VIGENTE"
            } else {
                estado.as_str()
            };
            sqlx::query(
                "UPDATE acopios
                 SET cantidad_entregada_m = ?1, estado = ?2
                 WHERE id = ?3",
            )
            .bind(nueva_entregada)
            .bind(nuevo_estado)
            .bind(acopio_id)
            .execute(&mut **tx)
            .await?;
        }
    }

    let directas_ids: Vec<i64> = sqlx::query_scalar(
        "SELECT id FROM entregas_directas WHERE entrega_id = ?1 AND estado = 'CONFIRMADO'",
    )
    .bind(entrega_id)
    .fetch_all(&mut **tx)
    .await?;

    sqlx::query(
        "UPDATE entregas_directas SET estado = ?1 WHERE entrega_id = ?2 AND estado = 'CONFIRMADO'",
    )
    .bind(modo.estado_operacion())
    .bind(entrega_id)
    .execute(&mut **tx)
    .await?;

    for dir_id in &directas_ids {
        sqlx::query(
            "UPDATE movimientos
             SET estado = ?1
             WHERE ref_entidad = 'entregas_directas' AND ref_id = ?2 AND tipo = 'ENTREGA_DIRECTA' AND estado = 'ACTIVO'",
        )
        .bind(modo.estado_operacion())
        .bind(dir_id)
        .execute(&mut **tx)
        .await?;
    }

    revertir_imputaciones_de_entrega_tx(tx, entrega_id).await?;

    sqlx::query("UPDATE entregas SET estado = ?1 WHERE id = ?2")
        .bind(modo.estado_operacion())
        .bind(entrega_id)
        .execute(&mut **tx)
        .await?;

    sqlx::query(
        "UPDATE movimientos
         SET estado = ?1
         WHERE ref_entidad = 'entregas' AND ref_id = ?2 AND tipo = 'ENTREGA' AND estado = 'ACTIVO'",
    )
    .bind(modo.estado_operacion())
    .bind(entrega_id)
    .execute(&mut **tx)
    .await?;

    let mov_comp_id = insertar_movimiento_tx(
        tx,
        actual.obra_id,
        modo.tipo_movimiento(),
        "entregas",
        entrega_id,
        None,
        &format!("{} de entrega #{entrega_id}", modo.etiqueta()),
        Some(motivo),
        fecha,
        equipo,
    )
    .await?;

    let valor_anterior = json!({
        "estado": actual.estado,
        "detalles_revertidos": detalles.len(),
        "directas_revertidas": directas_ids.len(),
    })
    .to_string();
    let valor_nuevo = json!({
        "estado": modo.estado_operacion(),
    })
    .to_string();

    let reg = insertar_correccion_tx(
        tx,
        Some(mov_comp_id),
        "entregas",
        entrega_id,
        modo.accion(),
        motivo,
        &valor_anterior,
        &valor_nuevo,
        equipo,
    )
    .await?;
    Ok((actual.obra_id, reg))
}

async fn baja_entrega_directa_tx(
    tx: &mut Transaction<'_, Sqlite>,
    directa_id: i64,
    motivo: &str,
    fecha: &str,
    equipo: &str,
    modo: ModoBaja,
) -> Result<(i64, RegistroCorreccionResponse), ApiError> {
    let actual: Option<EntregaDirectaActualRow> = sqlx::query_as(
        "SELECT obra_id, entrega_id, producto_id, cantidad_m, precio_apl_con_iva_cts, origen, estado
         FROM entregas_directas
         WHERE id = ?1",
    )
    .bind(directa_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::OperacionNoEncontrada(
        "entregas_directas",
        directa_id,
    ))?;
    if actual.estado != "CONFIRMADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "La entrega directa #{directa_id} ya está en estado {}",
            actual.estado
        ))
        .into());
    }

    sqlx::query("UPDATE entregas_directas SET estado = ?1 WHERE id = ?2")
        .bind(modo.estado_operacion())
        .bind(directa_id)
        .execute(&mut **tx)
        .await?;

    sqlx::query(
        "UPDATE movimientos
         SET estado = ?1
         WHERE ref_entidad = 'entregas_directas' AND ref_id = ?2 AND tipo = 'ENTREGA_DIRECTA' AND estado = 'ACTIVO'",
    )
    .bind(modo.estado_operacion())
    .bind(directa_id)
    .execute(&mut **tx)
    .await?;

    let subtotal = Cents::from_qty_and_unit_price(
        MilliQty::new(actual.cantidad_m)?,
        Cents::new(actual.precio_apl_con_iva_cts),
    )?
    .get();
    let mov_comp_id = insertar_movimiento_tx(
        tx,
        actual.obra_id,
        modo.tipo_movimiento(),
        "entregas_directas",
        directa_id,
        Some(-subtotal),
        &format!("{} de entrega directa #{directa_id}", modo.etiqueta()),
        Some(motivo),
        fecha,
        equipo,
    )
    .await?;

    let valor_anterior = json!({
        "estado": actual.estado,
        "entrega_id": actual.entrega_id,
        "producto_id": actual.producto_id,
        "cantidad_m": actual.cantidad_m,
        "origen": actual.origen,
    })
    .to_string();
    let valor_nuevo = json!({
        "estado": modo.estado_operacion(),
    })
    .to_string();

    let reg = insertar_correccion_tx(
        tx,
        Some(mov_comp_id),
        "entregas_directas",
        directa_id,
        modo.accion(),
        motivo,
        &valor_anterior,
        &valor_nuevo,
        equipo,
    )
    .await?;
    Ok((actual.obra_id, reg))
}

async fn baja_ajuste_tx(
    tx: &mut Transaction<'_, Sqlite>,
    movimiento_id: i64,
    motivo: &str,
    fecha: &str,
    equipo: &str,
    modo: ModoBaja,
) -> Result<(i64, RegistroCorreccionResponse), ApiError> {
    let actual: Option<MovimientoAjusteRow> = sqlx::query_as(
        "SELECT obra_id, ref_entidad, monto_cts, detalle, fecha, estado
         FROM movimientos
         WHERE id = ?1 AND tipo = 'AJUSTE'",
    )
    .bind(movimiento_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::OperacionNoEncontrada(
        "movimientos",
        movimiento_id,
    ))?;
    if actual.estado != "ACTIVO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El ajuste #{movimiento_id} ya está en estado {}",
            actual.estado
        ))
        .into());
    }

    sqlx::query("UPDATE movimientos SET estado = ?1 WHERE id = ?2")
        .bind(modo.estado_operacion())
        .bind(movimiento_id)
        .execute(&mut **tx)
        .await?;

    let mov_comp_id = insertar_movimiento_tx(
        tx,
        actual.obra_id,
        modo.tipo_movimiento(),
        "movimientos",
        movimiento_id,
        actual.monto_cts.map(|m| -m),
        &format!("{} de ajuste #{movimiento_id}", modo.etiqueta()),
        Some(motivo),
        fecha,
        equipo,
    )
    .await?;

    let valor_anterior = json!({
        "estado": actual.estado,
        "ref_entidad": actual.ref_entidad,
        "monto_cts": actual.monto_cts,
        "detalle": actual.detalle,
        "fecha": actual.fecha,
    })
    .to_string();
    let valor_nuevo = json!({
        "estado": modo.estado_operacion(),
    })
    .to_string();

    let reg = insertar_correccion_tx(
        tx,
        Some(mov_comp_id),
        "movimientos",
        movimiento_id,
        modo.accion(),
        motivo,
        &valor_anterior,
        &valor_nuevo,
        equipo,
    )
    .await?;
    Ok((actual.obra_id, reg))
}

pub async fn registrar_devolucion_acopio(
    State(state): State<AppState>,
    Path(acopio_id): Path<i64>,
    Json(req): Json<DevolucionAcopioRequest>,
) -> Result<Json<ResultadoDevolucion>, ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let fecha = validar_campo_obligatorio("fecha", &req.fecha)?.to_owned();
    let cantidad = MilliQty::new(req.cantidad_m)?;
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let (obra_id, valor_devuelto, nuevo_estado, valor_anterior, valor_nuevo) =
        aplicar_devolucion_sobre_acopio_tx(&mut tx, acopio_id, cantidad).await?;

    let detalle = format!(
        "Devolución sobre acopio #{acopio_id} ({} milésimas al precio original)",
        cantidad.get()
    );
    let mov_id = insertar_movimiento_tx(
        &mut tx,
        obra_id,
        "DEVOLUCION",
        "acopios",
        acopio_id,
        Some(valor_devuelto),
        &detalle,
        observaciones.as_deref().or(Some(&motivo)),
        &fecha,
        &equipo,
    )
    .await?;

    let reg = insertar_correccion_tx(
        &mut tx,
        Some(mov_id),
        "acopios",
        acopio_id,
        AccionCorreccion::Devolucion,
        &motivo,
        &valor_anterior,
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok(Json(ResultadoDevolucion {
        registro_correccion: reg,
        valor_devuelto_cts: valor_devuelto,
        nuevo_estado_acopio: nuevo_estado,
        saldo_acopios_cts: saldos.saldo_acopios_cts,
        saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
    }))
}

pub async fn registrar_cambio_acopio(
    State(state): State<AppState>,
    Path(acopio_id): Path<i64>,
    Json(req): Json<CambioAcopioRequest>,
) -> Result<(StatusCode, Json<ResultadoCambio>), ApiError> {
    let motivo = validar_motivo(&req.motivo)?.to_owned();
    let fecha = validar_campo_obligatorio("fecha", &req.fecha)?.to_owned();
    let cantidad_devuelta = MilliQty::new(req.cantidad_devuelta_m)?;
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let (obra_id, valor_devuelto, nuevo_estado_origen, valor_anterior, valor_nuevo_origen) =
        aplicar_devolucion_sobre_acopio_tx(&mut tx, acopio_id, cantidad_devuelta).await?;

    let prod: Option<(String, String, i64, i64)> = sqlx::query_as(
        "SELECT codigo, descripcion, precio_sin_iva_cts, precio_con_iva_cts
         FROM productos
         WHERE id = ?1",
    )
    .bind(req.producto_reemplazo_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (codigo, descripcion, ref_sin_iva, ref_con_iva) =
        prod.ok_or(DomainError::ProductoNoEncontrado(req.producto_reemplazo_id))?;

    let tiene_precio_manual =
        req.precio_especial_sin_iva_cts.is_some() || req.precio_especial_con_iva_cts.is_some();
    if es_precio_comodin(ref_sin_iva, ref_con_iva) && !tiene_precio_manual {
        return Err(DomainError::PrecioManualRequerido(descripcion).into());
    }

    let calc_nuevo = calcular_item_acopio(
        req.cantidad_reemplazo_m,
        ref_sin_iva,
        ref_con_iva,
        req.descuento_bps,
        req.precio_especial_sin_iva_cts,
        req.precio_especial_con_iva_cts,
    )?;

    let res_nuevo = sqlx::query(
        "INSERT INTO acopios (
             obra_id, producto_id, cantidad_comprometida_m, cantidad_entregada_m,
             precio_ref_sin_iva_cts, precio_ref_con_iva_cts, descuento_bps,
             precio_apl_sin_iva_cts, precio_apl_con_iva_cts, fecha, estado, observaciones, equipo
         ) VALUES (?1, ?2, ?3, 0, ?4, ?5, ?6, ?7, ?8, ?9, 'VIGENTE', ?10, ?11)",
    )
    .bind(obra_id)
    .bind(req.producto_reemplazo_id)
    .bind(calc_nuevo.cantidad_m.get())
    .bind(calc_nuevo.precio_ref_sin_iva_cts.get())
    .bind(calc_nuevo.precio_ref_con_iva_cts.get())
    .bind(i64::from(calc_nuevo.descuento_bps.get()))
    .bind(calc_nuevo.precio_apl_sin_iva_cts.get())
    .bind(calc_nuevo.precio_apl_con_iva_cts.get())
    .bind(&fecha)
    .bind(observaciones.as_deref())
    .bind(&equipo)
    .execute(&mut *tx)
    .await?;

    let nuevo_acopio_id = res_nuevo.last_insert_rowid();
    let diferencia = valor_devuelto
        .checked_sub(calc_nuevo.subtotal_con_iva_cts.get())
        .ok_or(DomainError::DesbordamientoAritmetico)?;

    let detalle =
        format!("Cambio de acopio #{acopio_id} por #{nuevo_acopio_id} ({codigo} - {descripcion})");
    let mov_id = insertar_movimiento_tx(
        &mut tx,
        obra_id,
        "CAMBIO",
        "acopios",
        acopio_id,
        Some(diferencia),
        &detalle,
        observaciones.as_deref().or(Some(&motivo)),
        &fecha,
        &equipo,
    )
    .await?;

    let valor_nuevo = json!({
        "origen": serde_json::from_str::<serde_json::Value>(&valor_nuevo_origen).unwrap_or_default(),
        "nuevo_acopio_id": nuevo_acopio_id,
        "producto_reemplazo_id": req.producto_reemplazo_id,
        "cantidad_reemplazo_m": calc_nuevo.cantidad_m.get(),
        "valor_devuelto_cts": valor_devuelto,
        "valor_nuevo_acopio_cts": calc_nuevo.subtotal_con_iva_cts.get(),
    })
    .to_string();

    let reg = insertar_correccion_tx(
        &mut tx,
        Some(mov_id),
        "acopios",
        acopio_id,
        AccionCorreccion::Cambio,
        &motivo,
        &valor_anterior,
        &valor_nuevo,
        &equipo,
    )
    .await?;

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(ResultadoCambio {
            registro_correccion: reg,
            valor_devuelto_cts: valor_devuelto,
            nuevo_acopio_id,
            valor_nuevo_acopio_cts: calc_nuevo.subtotal_con_iva_cts.get(),
            nuevo_estado_acopio_origen: nuevo_estado_origen,
            saldo_acopios_cts: saldos.saldo_acopios_cts,
            saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
        }),
    ))
}

async fn aplicar_devolucion_sobre_acopio_tx(
    tx: &mut Transaction<'_, Sqlite>,
    acopio_id: i64,
    cantidad: MilliQty,
) -> Result<(i64, i64, String, String, String), ApiError> {
    let actual: Option<AcopioActualRow> = sqlx::query_as(
        "SELECT obra_id, cantidad_comprometida_m, cantidad_entregada_m,
                precio_ref_sin_iva_cts, precio_ref_con_iva_cts, descuento_bps,
                precio_apl_sin_iva_cts, precio_apl_con_iva_cts, fecha, estado, observaciones
         FROM acopios
         WHERE id = ?1",
    )
    .bind(acopio_id)
    .fetch_optional(&mut **tx)
    .await?;
    let actual = actual.ok_or(DomainError::AcopioNoEncontrado(acopio_id))?;
    if actual.estado == "ANULADO" {
        return Err(DomainError::OperacionNoModificable(format!(
            "El acopio #{acopio_id} está anulado y no admite devoluciones ni cambios"
        ))
        .into());
    }

    if cantidad.get() > actual.cantidad_comprometida_m {
        return Err(DomainError::CantidadExcedeDisponible {
            solicitada_m: cantidad.get(),
            disponible_m: actual.cantidad_comprometida_m,
        }
        .into());
    }

    let valor_devuelto =
        calcular_valor_devolucion_acopio(cantidad, Cents::new(actual.precio_apl_con_iva_cts))?
            .get();

    let valor_anterior = json!({
        "estado": actual.estado,
        "cantidad_comprometida_m": actual.cantidad_comprometida_m,
        "cantidad_entregada_m": actual.cantidad_entregada_m,
        "precio_apl_con_iva_cts": actual.precio_apl_con_iva_cts,
    })
    .to_string();

    let (nuevo_estado, valor_nuevo) = if cantidad.get() == actual.cantidad_comprometida_m {
        // Preservamos cantidad_comprometida_m > 0 por restricción CHECK de la tabla.
        sqlx::query(
            "UPDATE acopios SET estado = 'ANULADO', cantidad_entregada_m = 0 WHERE id = ?1",
        )
        .bind(acopio_id)
        .execute(&mut **tx)
        .await?;
        revertir_imputaciones_de_acopio_tx(tx, acopio_id).await?;
        (
            "ANULADO".to_owned(),
            json!({
                "estado": "ANULADO",
                "cantidad_devuelta_m": cantidad.get(),
                "valor_devuelto_cts": valor_devuelto,
            })
            .to_string(),
        )
    } else {
        let nueva_comprometida = actual
            .cantidad_comprometida_m
            .checked_sub(cantidad.get())
            .ok_or(DomainError::DesbordamientoAritmetico)?;
        let nueva_entregada = actual.cantidad_entregada_m.min(nueva_comprometida);
        let estado_siguiente = if nueva_entregada == nueva_comprometida {
            "COMPLETADO"
        } else {
            "VIGENTE"
        };
        sqlx::query(
            "UPDATE acopios
             SET cantidad_comprometida_m = ?1,
                 cantidad_entregada_m = ?2,
                 estado = ?3
             WHERE id = ?4",
        )
        .bind(nueva_comprometida)
        .bind(nueva_entregada)
        .bind(estado_siguiente)
        .bind(acopio_id)
        .execute(&mut **tx)
        .await?;
        (
            estado_siguiente.to_owned(),
            json!({
                "estado": estado_siguiente,
                "cantidad_comprometida_m": nueva_comprometida,
                "cantidad_entregada_m": nueva_entregada,
                "cantidad_devuelta_m": cantidad.get(),
                "valor_devuelto_cts": valor_devuelto,
            })
            .to_string(),
        )
    };

    Ok((
        actual.obra_id,
        valor_devuelto,
        nuevo_estado,
        valor_anterior,
        valor_nuevo,
    ))
}

async fn revertir_imputaciones_de_acopio_tx(
    tx: &mut Transaction<'_, Sqlite>,
    acopio_id: i64,
) -> Result<(), ApiError> {
    let imps: Vec<(i64, i64, i64)> = sqlx::query_as(
        "SELECT id, pago_aporte_id, monto_imputado_cts
         FROM imputaciones_aportes
         WHERE acopio_id = ?1 AND estado = 'ACTIVA'",
    )
    .bind(acopio_id)
    .fetch_all(&mut **tx)
    .await?;
    restaurar_pagos_y_marcar_imputaciones_tx(tx, &imps).await
}

async fn revertir_imputaciones_de_entrega_tx(
    tx: &mut Transaction<'_, Sqlite>,
    entrega_id: i64,
) -> Result<(), ApiError> {
    let imps: Vec<(i64, i64, i64)> = sqlx::query_as(
        "SELECT id, pago_aporte_id, monto_imputado_cts
         FROM imputaciones_aportes
         WHERE entrega_id = ?1 AND estado = 'ACTIVA'",
    )
    .bind(entrega_id)
    .fetch_all(&mut **tx)
    .await?;
    restaurar_pagos_y_marcar_imputaciones_tx(tx, &imps).await
}

async fn restaurar_pagos_y_marcar_imputaciones_tx(
    tx: &mut Transaction<'_, Sqlite>,
    imps: &[(i64, i64, i64)],
) -> Result<(), ApiError> {
    for (imp_id, pago_id, monto_imputado) in imps {
        sqlx::query("UPDATE imputaciones_aportes SET estado = 'REVERTIDA' WHERE id = ?1")
            .bind(imp_id)
            .execute(&mut **tx)
            .await?;

        sqlx::query(
            "UPDATE pagos_aportes
             SET monto_remanente_cts = MIN(monto_total_cts, monto_remanente_cts + ?1)
             WHERE id = ?2 AND estado = 'CONFIRMADO'",
        )
        .bind(monto_imputado)
        .bind(pago_id)
        .execute(&mut **tx)
        .await?;
    }
    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn insertar_movimiento_tx(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    tipo: &str,
    ref_entidad: &str,
    ref_id: i64,
    monto_cts: Option<i64>,
    detalle: &str,
    observaciones: Option<&str>,
    fecha: &str,
    equipo: &str,
) -> Result<i64, ApiError> {
    let res = sqlx::query(
        "INSERT INTO movimientos (
             obra_id, tipo, ref_entidad, ref_id, monto_cts, detalle, observaciones, fecha, estado, equipo
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'ACTIVO', ?9)",
    )
    .bind(obra_id)
    .bind(tipo)
    .bind(ref_entidad)
    .bind(ref_id)
    .bind(monto_cts)
    .bind(detalle)
    .bind(observaciones)
    .bind(fecha)
    .bind(equipo)
    .execute(&mut **tx)
    .await?;
    Ok(res.last_insert_rowid())
}

#[allow(clippy::too_many_arguments)]
async fn insertar_correccion_tx(
    tx: &mut Transaction<'_, Sqlite>,
    movimiento_id: Option<i64>,
    entidad: &str,
    entidad_id: i64,
    accion: AccionCorreccion,
    motivo: &str,
    valor_anterior: &str,
    valor_nuevo: &str,
    equipo: &str,
) -> Result<RegistroCorreccionResponse, ApiError> {
    let res = sqlx::query(
        "INSERT INTO registros_correccion (
             movimiento_id, entidad, entidad_id, accion, motivo,
             valor_anterior, valor_nuevo, fecha_hora, equipo
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), ?8)",
    )
    .bind(movimiento_id)
    .bind(entidad)
    .bind(entidad_id)
    .bind(accion.as_str())
    .bind(motivo)
    .bind(valor_anterior)
    .bind(valor_nuevo)
    .bind(equipo)
    .execute(&mut **tx)
    .await?;

    let row: RegistroCorreccionRow = sqlx::query_as(
        "SELECT id, movimiento_id, entidad, entidad_id, accion, motivo,
                valor_anterior, valor_nuevo, fecha_hora, equipo
         FROM registros_correccion
         WHERE id = ?1",
    )
    .bind(res.last_insert_rowid())
    .fetch_one(&mut **tx)
    .await?;

    RegistroCorreccionResponse::try_from(row).map_err(ApiError::from)
}

pub async fn listar_correcciones(
    State(state): State<AppState>,
    Query(query): Query<CorreccionesQuery>,
) -> Result<Json<PaginaRespuesta<RegistroCorreccionResponse>>, ApiError> {
    let page = query.page.unwrap_or(DEFAULT_PAGE).max(1);
    let page_size = query
        .page_size
        .unwrap_or(DEFAULT_PAGE_SIZE)
        .clamp(1, MAX_PAGE_SIZE);
    let offset = i64::from(page - 1) * i64::from(page_size);

    let mut count_qb: QueryBuilder<'_, Sqlite> =
        QueryBuilder::new("SELECT COUNT(*) FROM registros_correccion WHERE 1 = 1");
    aplicar_filtros_correcciones(&mut count_qb, &query);
    let total: i64 = count_qb
        .build_query_scalar()
        .fetch_one(&state.pool())
        .await?;

    let mut data_qb: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT id, movimiento_id, entidad, entidad_id, accion, motivo,
                valor_anterior, valor_nuevo, fecha_hora, equipo
         FROM registros_correccion
         WHERE 1 = 1",
    );
    aplicar_filtros_correcciones(&mut data_qb, &query);
    data_qb.push(" ORDER BY fecha_hora DESC, id DESC LIMIT ");
    data_qb.push_bind(i64::from(page_size));
    data_qb.push(" OFFSET ");
    data_qb.push_bind(offset);

    let rows: Vec<RegistroCorreccionRow> =
        data_qb.build_query_as().fetch_all(&state.pool()).await?;
    let items = rows
        .into_iter()
        .map(RegistroCorreccionResponse::try_from)
        .collect::<Result<Vec<_>, _>>()?;

    Ok(Json(PaginaRespuesta {
        total,
        items,
        page,
        page_size,
    }))
}

fn aplicar_filtros_correcciones(qb: &mut QueryBuilder<'_, Sqlite>, query: &CorreccionesQuery) {
    if let Some(entidad) = normalizar_opcional(query.entidad.as_deref()) {
        qb.push(" AND entidad = ");
        qb.push_bind(entidad.to_ascii_lowercase());
    }
    if let Some(entidad_id) = query.entidad_id {
        qb.push(" AND entidad_id = ");
        qb.push_bind(entidad_id);
    }
    if let Some(accion) = normalizar_opcional(query.accion.as_deref()) {
        qb.push(" AND accion = ");
        qb.push_bind(accion.to_ascii_uppercase());
    }
    if let Some(desde) = normalizar_opcional(query.fecha_desde.as_deref()) {
        qb.push(" AND fecha_hora >= ");
        qb.push_bind(desde);
    }
    if let Some(hasta) = normalizar_opcional(query.fecha_hasta.as_deref()) {
        qb.push(" AND fecha_hora <= ");
        qb.push_bind(hasta);
    }
}
