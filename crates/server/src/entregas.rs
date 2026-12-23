use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use pedemonte_domain::{
    Cents, DomainError, ImputacionFifo, MilliQty, OrigenEntregaDirecta,
    calcular_desglose_retiro_acopio, es_precio_comodin, validar_campo_obligatorio,
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, QueryBuilder, Sqlite, Transaction};

use crate::economia::{
    MovimientoResumen, aplicar_fifo_tx, calcular_saldos_obra_tx, normalizar_equipo,
    normalizar_opcional, verificar_obra_existe,
};
use crate::error::ApiError;
use crate::http::AppState;

const DEFAULT_PAGE: u32 = 1;
const DEFAULT_PAGE_SIZE: u32 = 20;
const MAX_PAGE_SIZE: u32 = 100;

#[derive(Debug, Clone, Deserialize)]
pub struct ItemEntregaInput {
    pub acopio_id: Option<i64>,
    pub producto_id: Option<i64>,
    pub cantidad_m: i64,
    #[serde(default)]
    pub usar_saldo_a_cuenta: bool,
    pub precio_manual_sin_iva_cts: Option<i64>,
    pub precio_manual_con_iva_cts: Option<i64>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct RegistrarEntregaRequest {
    pub fecha_entrega: String,
    pub retirador_nombre: String,
    pub retirador_dni: String,
    pub observaciones: Option<String>,
    pub equipo: Option<String>,
    pub items: Vec<ItemEntregaInput>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntregaResponse {
    pub id: i64,
    pub obra_id: i64,
    pub fecha_entrega: String,
    pub retirador_nombre: String,
    pub retirador_dni: String,
    pub estado: String,
    pub observaciones: Option<String>,
    pub equipo: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DetalleEntregaResponse {
    pub id: i64,
    pub entrega_id: i64,
    pub acopio_id: i64,
    pub producto_id: i64,
    pub producto_codigo: String,
    pub producto_descripcion: String,
    pub cantidad_m: i64,
    pub precio_apl_sin_iva_cts: i64,
    pub precio_apl_con_iva_cts: i64,
    pub subtotal_con_iva_cts: i64,
    pub estado: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntregaDirectaResponse {
    pub id: i64,
    pub obra_id: i64,
    pub entrega_id: i64,
    pub producto_id: i64,
    pub producto_codigo: String,
    pub producto_descripcion: String,
    pub acopio_origen_id: Option<i64>,
    pub cantidad_m: i64,
    pub precio_apl_sin_iva_cts: i64,
    pub precio_apl_con_iva_cts: i64,
    pub subtotal_con_iva_cts: i64,
    pub origen: OrigenEntregaDirecta,
    pub estado: String,
    pub creado_en: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoEntrega {
    pub entrega: EntregaResponse,
    pub detalles: Vec<DetalleEntregaResponse>,
    pub entregas_directas: Vec<EntregaDirectaResponse>,
    pub imputaciones_fifo: Vec<ImputacionFifo>,
    pub advertencias: Vec<String>,
    pub saldo_acopios_cts: i64,
    pub saldo_entregas_directas_cts: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntregaListaItem {
    pub id: i64,
    pub obra_id: i64,
    pub obra_nombre: String,
    pub cliente_id: i64,
    pub cliente_nombre: String,
    pub fecha_entrega: String,
    pub retirador_nombre: String,
    pub retirador_dni: String,
    pub estado: String,
    pub observaciones: Option<String>,
    pub equipo: String,
    pub cantidad_items: i64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DetalleCompletoEntregaResponse {
    pub entrega: EntregaResponse,
    pub obra_nombre: String,
    pub cliente_nombre: String,
    pub cliente_telefono: String,
    pub detalles: Vec<DetalleEntregaResponse>,
    pub entregas_directas: Vec<EntregaDirectaResponse>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MovimientoListaItem {
    pub obra_id: i64,
    pub obra_nombre: String,
    pub cliente_id: i64,
    pub cliente_nombre: String,
    #[serde(flatten)]
    pub movimiento: MovimientoResumen,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PaginaRespuesta<T> {
    pub total: i64,
    pub items: Vec<T>,
    pub page: u32,
    pub page_size: u32,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct EntregasQuery {
    pub q: Option<String>,
    pub fecha_desde: Option<String>,
    pub fecha_hasta: Option<String>,
    pub obra_id: Option<i64>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct MovimientosQuery {
    pub q: Option<String>,
    pub tipo: Option<String>,
    pub fecha_desde: Option<String>,
    pub fecha_hasta: Option<String>,
    pub obra_id: Option<i64>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(FromRow)]
struct AcopioParaEntregaRow {
    producto_id: i64,
    producto_codigo: String,
    producto_descripcion: String,
    producto_sin_iva_cts: i64,
    producto_con_iva_cts: i64,
    cantidad_comprometida_m: i64,
    cantidad_entregada_m: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    estado: String,
}

#[derive(FromRow)]
struct EntregaRow {
    id: i64,
    obra_id: i64,
    fecha_entrega: String,
    retirador_nombre: String,
    retirador_dni: String,
    estado: String,
    observaciones: Option<String>,
    equipo: String,
}

impl From<EntregaRow> for EntregaResponse {
    fn from(row: EntregaRow) -> Self {
        Self {
            id: row.id,
            obra_id: row.obra_id,
            fecha_entrega: row.fecha_entrega,
            retirador_nombre: row.retirador_nombre,
            retirador_dni: row.retirador_dni,
            estado: row.estado,
            observaciones: row.observaciones,
            equipo: row.equipo,
        }
    }
}

#[derive(FromRow)]
struct EntregaCabeceraRow {
    id: i64,
    obra_id: i64,
    obra_nombre: String,
    cliente_nombre: String,
    cliente_telefono: String,
    fecha_entrega: String,
    retirador_nombre: String,
    retirador_dni: String,
    estado: String,
    observaciones: Option<String>,
    equipo: String,
}

#[derive(FromRow)]
struct EntregaListaRow {
    id: i64,
    obra_id: i64,
    obra_nombre: String,
    cliente_id: i64,
    cliente_nombre: String,
    fecha_entrega: String,
    retirador_nombre: String,
    retirador_dni: String,
    estado: String,
    observaciones: Option<String>,
    equipo: String,
    cantidad_items: i64,
}

impl From<EntregaListaRow> for EntregaListaItem {
    fn from(row: EntregaListaRow) -> Self {
        Self {
            id: row.id,
            obra_id: row.obra_id,
            obra_nombre: row.obra_nombre,
            cliente_id: row.cliente_id,
            cliente_nombre: row.cliente_nombre,
            fecha_entrega: row.fecha_entrega,
            retirador_nombre: row.retirador_nombre,
            retirador_dni: row.retirador_dni,
            estado: row.estado,
            observaciones: row.observaciones,
            equipo: row.equipo,
            cantidad_items: row.cantidad_items,
        }
    }
}

#[derive(FromRow)]
struct DetalleEntregaRow {
    id: i64,
    entrega_id: i64,
    acopio_id: i64,
    producto_id: i64,
    producto_codigo: String,
    producto_descripcion: String,
    cantidad_m: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    estado: String,
}

impl TryFrom<DetalleEntregaRow> for DetalleEntregaResponse {
    type Error = DomainError;

    fn try_from(row: DetalleEntregaRow) -> Result<Self, Self::Error> {
        let subtotal_con_iva_cts = Cents::from_qty_and_unit_price(
            MilliQty::new(row.cantidad_m)?,
            Cents::new(row.precio_apl_con_iva_cts),
        )?
        .get();
        Ok(Self {
            id: row.id,
            entrega_id: row.entrega_id,
            acopio_id: row.acopio_id,
            producto_id: row.producto_id,
            producto_codigo: row.producto_codigo,
            producto_descripcion: row.producto_descripcion,
            cantidad_m: row.cantidad_m,
            precio_apl_sin_iva_cts: row.precio_apl_sin_iva_cts,
            precio_apl_con_iva_cts: row.precio_apl_con_iva_cts,
            subtotal_con_iva_cts,
            estado: row.estado,
        })
    }
}

#[derive(FromRow)]
struct EntregaDirectaRow {
    id: i64,
    obra_id: i64,
    entrega_id: i64,
    producto_id: i64,
    producto_codigo: String,
    producto_descripcion: String,
    acopio_origen_id: Option<i64>,
    cantidad_m: i64,
    precio_apl_sin_iva_cts: i64,
    precio_apl_con_iva_cts: i64,
    origen: String,
    estado: String,
    creado_en: String,
}

impl TryFrom<EntregaDirectaRow> for EntregaDirectaResponse {
    type Error = DomainError;

    fn try_from(row: EntregaDirectaRow) -> Result<Self, Self::Error> {
        let subtotal_con_iva_cts = Cents::from_qty_and_unit_price(
            MilliQty::new(row.cantidad_m)?,
            Cents::new(row.precio_apl_con_iva_cts),
        )?
        .get();
        let origen = OrigenEntregaDirecta::try_from(row.origen.as_str())?;
        Ok(Self {
            id: row.id,
            obra_id: row.obra_id,
            entrega_id: row.entrega_id,
            producto_id: row.producto_id,
            producto_codigo: row.producto_codigo,
            producto_descripcion: row.producto_descripcion,
            acopio_origen_id: row.acopio_origen_id,
            cantidad_m: row.cantidad_m,
            precio_apl_sin_iva_cts: row.precio_apl_sin_iva_cts,
            precio_apl_con_iva_cts: row.precio_apl_con_iva_cts,
            subtotal_con_iva_cts,
            origen,
            estado: row.estado,
            creado_en: row.creado_en,
        })
    }
}

#[derive(FromRow)]
struct MovimientoListaRow {
    id: i64,
    obra_id: i64,
    obra_nombre: String,
    cliente_id: i64,
    cliente_nombre: String,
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

impl From<MovimientoListaRow> for MovimientoListaItem {
    fn from(row: MovimientoListaRow) -> Self {
        Self {
            obra_id: row.obra_id,
            obra_nombre: row.obra_nombre,
            cliente_id: row.cliente_id,
            cliente_nombre: row.cliente_nombre,
            movimiento: MovimientoResumen {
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
            },
        }
    }
}

pub async fn registrar_entrega(
    State(state): State<AppState>,
    Path(obra_id): Path<i64>,
    Json(req): Json<RegistrarEntregaRequest>,
) -> Result<(StatusCode, Json<ResultadoEntrega>), ApiError> {
    if req.items.is_empty() {
        return Err(DomainError::EntregaSinItems.into());
    }

    let fecha_entrega = validar_campo_obligatorio("fecha_entrega", &req.fecha_entrega)?.to_owned();
    let retirador_nombre =
        validar_campo_obligatorio("retirador_nombre", &req.retirador_nombre)?.to_owned();
    let retirador_dni = validar_campo_obligatorio("retirador_dni", &req.retirador_dni)?.to_owned();
    let observaciones = normalizar_opcional(req.observaciones.as_deref());
    let equipo = normalizar_equipo(req.equipo.as_deref());

    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    verificar_obra_existe(&mut tx, obra_id).await?;

    let res_entrega = sqlx::query(
        "INSERT INTO entregas (
             obra_id, fecha_entrega, retirador_nombre, retirador_dni, estado, observaciones, equipo
         ) VALUES (?1, ?2, ?3, ?4, 'CONFIRMADO', ?5, ?6)",
    )
    .bind(obra_id)
    .bind(&fecha_entrega)
    .bind(&retirador_nombre)
    .bind(&retirador_dni)
    .bind(observaciones.as_deref())
    .bind(&equipo)
    .execute(&mut *tx)
    .await?;

    let entrega_id = res_entrega.last_insert_rowid();
    let mut detalles = Vec::new();
    let mut entregas_directas = Vec::new();
    let mut imputaciones_fifo = Vec::new();
    let mut advertencias = Vec::new();

    for item in &req.items {
        let cantidad = MilliQty::new(item.cantidad_m)?;
        if let Some(acopio_id) = item.acopio_id {
            procesar_item_con_acopio(
                &mut tx,
                obra_id,
                entrega_id,
                acopio_id,
                cantidad,
                item,
                &fecha_entrega,
                &retirador_nombre,
                observaciones.as_deref(),
                &equipo,
                &mut detalles,
                &mut entregas_directas,
                &mut advertencias,
            )
            .await?;
        } else {
            let producto_id = item
                .producto_id
                .ok_or(DomainError::DatoObligatorio("producto_id"))?;
            procesar_item_sin_acopio(
                &mut tx,
                obra_id,
                entrega_id,
                producto_id,
                cantidad,
                item,
                &fecha_entrega,
                &retirador_nombre,
                observaciones.as_deref(),
                &equipo,
                &mut entregas_directas,
                &mut imputaciones_fifo,
                &mut advertencias,
            )
            .await?;
        }
    }

    let saldos = calcular_saldos_obra_tx(&mut tx, obra_id).await?;
    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(ResultadoEntrega {
            entrega: EntregaResponse {
                id: entrega_id,
                obra_id,
                fecha_entrega,
                retirador_nombre,
                retirador_dni,
                estado: "CONFIRMADO".to_owned(),
                observaciones,
                equipo,
            },
            detalles,
            entregas_directas,
            imputaciones_fifo,
            advertencias,
            saldo_acopios_cts: saldos.saldo_acopios_cts,
            saldo_entregas_directas_cts: saldos.saldo_entregas_directas_cts,
        }),
    ))
}

#[allow(clippy::too_many_arguments)]
async fn procesar_item_con_acopio(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    entrega_id: i64,
    acopio_id: i64,
    cantidad: MilliQty,
    item: &ItemEntregaInput,
    fecha_entrega: &str,
    retirador_nombre: &str,
    observaciones: Option<&str>,
    equipo: &str,
    detalles: &mut Vec<DetalleEntregaResponse>,
    entregas_directas: &mut Vec<EntregaDirectaResponse>,
    advertencias: &mut Vec<String>,
) -> Result<(), ApiError> {
    let acopio: Option<AcopioParaEntregaRow> = sqlx::query_as(
        "SELECT
             a.producto_id,
             p.codigo AS producto_codigo,
             p.descripcion AS producto_descripcion,
             p.precio_sin_iva_cts AS producto_sin_iva_cts,
             p.precio_con_iva_cts AS producto_con_iva_cts,
             a.cantidad_comprometida_m,
             a.cantidad_entregada_m,
             a.precio_apl_sin_iva_cts,
             a.precio_apl_con_iva_cts,
             a.estado
         FROM acopios a
         INNER JOIN productos p ON p.id = a.producto_id
         WHERE a.id = ?1 AND a.obra_id = ?2",
    )
    .bind(acopio_id)
    .bind(obra_id)
    .fetch_optional(&mut **tx)
    .await?;

    let acopio = acopio.ok_or(DomainError::AcopioNoEncontrado(acopio_id))?;
    if acopio.estado != "VIGENTE" {
        return Err(DomainError::AcopioNoVigente(acopio_id).into());
    }

    let disponible_m = acopio
        .cantidad_comprometida_m
        .checked_sub(acopio.cantidad_entregada_m)
        .ok_or(DomainError::DesbordamientoAritmetico)?
        .max(0);
    let desglose = calcular_desglose_retiro_acopio(cantidad, disponible_m)?;

    if desglose.cantidad_desde_acopio_m > 0 {
        let desde_qty = MilliQty::new(desglose.cantidad_desde_acopio_m)?;
        let res_det = sqlx::query(
            "INSERT INTO detalles_entrega (
                 entrega_id, acopio_id, producto_id, cantidad_m,
                 precio_apl_sin_iva_cts, precio_apl_con_iva_cts, estado
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'CONFIRMADO')",
        )
        .bind(entrega_id)
        .bind(acopio_id)
        .bind(acopio.producto_id)
        .bind(desglose.cantidad_desde_acopio_m)
        .bind(acopio.precio_apl_sin_iva_cts)
        .bind(acopio.precio_apl_con_iva_cts)
        .execute(&mut **tx)
        .await?;

        let nueva_entregada = acopio
            .cantidad_entregada_m
            .checked_add(desglose.cantidad_desde_acopio_m)
            .ok_or(DomainError::DesbordamientoAritmetico)?;
        let nuevo_estado = if desglose.acopio_completado {
            "COMPLETADO"
        } else {
            "VIGENTE"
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

        let subtotal =
            Cents::from_qty_and_unit_price(desde_qty, Cents::new(acopio.precio_apl_con_iva_cts))?
                .get();
        let detalle_mov = format!(
            "{} - {} (Retiró: {retirador_nombre})",
            acopio.producto_codigo, acopio.producto_descripcion
        );
        insertar_movimiento_tx(
            tx,
            obra_id,
            "ENTREGA",
            "entregas",
            entrega_id,
            Some(subtotal),
            &detalle_mov,
            observaciones,
            fecha_entrega,
            equipo,
        )
        .await?;

        detalles.push(DetalleEntregaResponse {
            id: res_det.last_insert_rowid(),
            entrega_id,
            acopio_id,
            producto_id: acopio.producto_id,
            producto_codigo: acopio.producto_codigo.clone(),
            producto_descripcion: acopio.producto_descripcion.clone(),
            cantidad_m: desglose.cantidad_desde_acopio_m,
            precio_apl_sin_iva_cts: acopio.precio_apl_sin_iva_cts,
            precio_apl_con_iva_cts: acopio.precio_apl_con_iva_cts,
            subtotal_con_iva_cts: subtotal,
            estado: "CONFIRMADO".to_owned(),
        });
    }

    if desglose.cantidad_excedente_m > 0 {
        let (precio_sin, precio_con) = resolver_precio_directo(
            &acopio.producto_descripcion,
            acopio.producto_sin_iva_cts,
            acopio.producto_con_iva_cts,
            item.precio_manual_sin_iva_cts,
            item.precio_manual_con_iva_cts,
        )?;
        let directa = insertar_entrega_directa_tx(
            tx,
            obra_id,
            entrega_id,
            acopio.producto_id,
            &acopio.producto_codigo,
            &acopio.producto_descripcion,
            Some(acopio_id),
            MilliQty::new(desglose.cantidad_excedente_m)?,
            precio_sin,
            precio_con,
            OrigenEntregaDirecta::Excedente,
            fecha_entrega,
            retirador_nombre,
            observaciones,
            equipo,
        )
        .await?;
        entregas_directas.push(directa);
        advertencias.push(format!(
            "El retiro de '{}' superó el disponible del acopio #{acopio_id}; el excedente se registró como entrega directa.",
            acopio.producto_descripcion
        ));
    }

    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn procesar_item_sin_acopio(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    entrega_id: i64,
    producto_id: i64,
    cantidad: MilliQty,
    item: &ItemEntregaInput,
    fecha_entrega: &str,
    retirador_nombre: &str,
    observaciones: Option<&str>,
    equipo: &str,
    entregas_directas: &mut Vec<EntregaDirectaResponse>,
    imputaciones_fifo: &mut Vec<ImputacionFifo>,
    advertencias: &mut Vec<String>,
) -> Result<(), ApiError> {
    let prod: Option<(String, String, i64, i64)> = sqlx::query_as(
        "SELECT codigo, descripcion, precio_sin_iva_cts, precio_con_iva_cts
         FROM productos
         WHERE id = ?1",
    )
    .bind(producto_id)
    .fetch_optional(&mut **tx)
    .await?;

    let (codigo, descripcion, prod_sin_iva, prod_con_iva) =
        prod.ok_or(DomainError::ProductoNoEncontrado(producto_id))?;

    if item.usar_saldo_a_cuenta {
        let fifo = aplicar_fifo_tx(
            tx,
            obra_id,
            producto_id,
            None,
            Some(entrega_id),
            cantidad,
            fecha_entrega,
        )
        .await?;

        if fifo.cantidad_cubierta_m > 0 {
            let detalle_mov = format!(
                "{codigo} - {descripcion} con saldo a cuenta FIFO (Retiró: {retirador_nombre})"
            );
            insertar_movimiento_tx(
                tx,
                obra_id,
                "ENTREGA",
                "entregas",
                entrega_id,
                Some(fifo.monto_total_imputado_cts),
                &detalle_mov,
                observaciones,
                fecha_entrega,
                equipo,
            )
            .await?;
            imputaciones_fifo.extend(fifo.imputaciones);
        }

        if fifo.cantidad_sin_cubrir_m > 0 {
            let (precio_sin, precio_con) = resolver_precio_directo(
                &descripcion,
                prod_sin_iva,
                prod_con_iva,
                item.precio_manual_sin_iva_cts,
                item.precio_manual_con_iva_cts,
            )?;
            let directa = insertar_entrega_directa_tx(
                tx,
                obra_id,
                entrega_id,
                producto_id,
                &codigo,
                &descripcion,
                None,
                MilliQty::new(fifo.cantidad_sin_cubrir_m)?,
                precio_sin,
                precio_con,
                OrigenEntregaDirecta::SinAcopio,
                fecha_entrega,
                retirador_nombre,
                observaciones,
                equipo,
            )
            .await?;
            entregas_directas.push(directa);
            advertencias.push(format!(
                "El saldo a cuenta no cubrió el total de '{descripcion}'; el remanente se registró como entrega directa."
            ));
        }

        return Ok(());
    }

    let (precio_sin, precio_con) = resolver_precio_directo(
        &descripcion,
        prod_sin_iva,
        prod_con_iva,
        item.precio_manual_sin_iva_cts,
        item.precio_manual_con_iva_cts,
    )?;
    let directa = insertar_entrega_directa_tx(
        tx,
        obra_id,
        entrega_id,
        producto_id,
        &codigo,
        &descripcion,
        None,
        cantidad,
        precio_sin,
        precio_con,
        OrigenEntregaDirecta::SinAcopio,
        fecha_entrega,
        retirador_nombre,
        observaciones,
        equipo,
    )
    .await?;
    entregas_directas.push(directa);
    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn insertar_entrega_directa_tx(
    tx: &mut Transaction<'_, Sqlite>,
    obra_id: i64,
    entrega_id: i64,
    producto_id: i64,
    producto_codigo: &str,
    producto_descripcion: &str,
    acopio_origen_id: Option<i64>,
    cantidad: MilliQty,
    precio_sin_iva_cts: i64,
    precio_con_iva_cts: i64,
    origen: OrigenEntregaDirecta,
    fecha_entrega: &str,
    retirador_nombre: &str,
    observaciones: Option<&str>,
    equipo: &str,
) -> Result<EntregaDirectaResponse, ApiError> {
    let res = sqlx::query(
        "INSERT INTO entregas_directas (
             obra_id, entrega_id, producto_id, acopio_origen_id, cantidad_m,
             precio_apl_sin_iva_cts, precio_apl_con_iva_cts, origen, estado, creado_en
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'CONFIRMADO', ?9)",
    )
    .bind(obra_id)
    .bind(entrega_id)
    .bind(producto_id)
    .bind(acopio_origen_id)
    .bind(cantidad.get())
    .bind(precio_sin_iva_cts)
    .bind(precio_con_iva_cts)
    .bind(origen.as_str())
    .bind(fecha_entrega)
    .execute(&mut **tx)
    .await?;

    let directa_id = res.last_insert_rowid();
    let subtotal = Cents::from_qty_and_unit_price(cantidad, Cents::new(precio_con_iva_cts))?.get();
    let etiqueta_origen = match origen {
        OrigenEntregaDirecta::Excedente => "Excedente de acopio",
        OrigenEntregaDirecta::SinAcopio => "Entrega directa sin acopio",
    };
    let detalle_mov = format!(
        "{producto_codigo} - {producto_descripcion} ({etiqueta_origen}, Retiró: {retirador_nombre})"
    );
    insertar_movimiento_tx(
        tx,
        obra_id,
        "ENTREGA_DIRECTA",
        "entregas_directas",
        directa_id,
        Some(subtotal),
        &detalle_mov,
        observaciones,
        fecha_entrega,
        equipo,
    )
    .await?;

    Ok(EntregaDirectaResponse {
        id: directa_id,
        obra_id,
        entrega_id,
        producto_id,
        producto_codigo: producto_codigo.to_owned(),
        producto_descripcion: producto_descripcion.to_owned(),
        acopio_origen_id,
        cantidad_m: cantidad.get(),
        precio_apl_sin_iva_cts: precio_sin_iva_cts,
        precio_apl_con_iva_cts: precio_con_iva_cts,
        subtotal_con_iva_cts: subtotal,
        origen,
        estado: "CONFIRMADO".to_owned(),
        creado_en: fecha_entrega.to_owned(),
    })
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
) -> Result<(), ApiError> {
    sqlx::query(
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
    Ok(())
}

fn resolver_precio_directo(
    descripcion: &str,
    prod_sin_iva_cts: i64,
    prod_con_iva_cts: i64,
    manual_sin_iva_cts: Option<i64>,
    manual_con_iva_cts: Option<i64>,
) -> Result<(i64, i64), DomainError> {
    if manual_sin_iva_cts.is_none()
        && manual_con_iva_cts.is_none()
        && es_precio_comodin(prod_sin_iva_cts, prod_con_iva_cts)
    {
        return Err(DomainError::PrecioManualRequerido(descripcion.to_owned()));
    }

    let sin_iva = manual_sin_iva_cts.unwrap_or(prod_sin_iva_cts);
    let con_iva = manual_con_iva_cts.unwrap_or(prod_con_iva_cts);
    if sin_iva < 0 {
        return Err(DomainError::PrecioInvalido("precio_manual_sin_iva_cts"));
    }
    if con_iva < 0 {
        return Err(DomainError::PrecioInvalido("precio_manual_con_iva_cts"));
    }
    Ok((sin_iva, con_iva))
}

pub async fn listar_entregas(
    State(state): State<AppState>,
    Query(query): Query<EntregasQuery>,
) -> Result<Json<PaginaRespuesta<EntregaListaItem>>, ApiError> {
    let page = query.page.unwrap_or(DEFAULT_PAGE).max(1);
    let page_size = query
        .page_size
        .unwrap_or(DEFAULT_PAGE_SIZE)
        .clamp(1, MAX_PAGE_SIZE);
    let offset = i64::from(page - 1) * i64::from(page_size);

    let mut count_qb: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT COUNT(*)
         FROM entregas e
         INNER JOIN obras o ON o.id = e.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE 1 = 1",
    );
    aplicar_filtros_entregas(&mut count_qb, &query);
    let total: i64 = count_qb
        .build_query_scalar()
        .fetch_one(&state.pool())
        .await?;

    let mut data_qb: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT
             e.id,
             e.obra_id,
             o.nombre AS obra_nombre,
             c.id AS cliente_id,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             e.fecha_entrega,
             e.retirador_nombre,
             e.retirador_dni,
             e.estado,
             e.observaciones,
             e.equipo,
             (
                 (SELECT COUNT(*) FROM detalles_entrega d WHERE d.entrega_id = e.id) +
                 (SELECT COUNT(*) FROM entregas_directas ed WHERE ed.entrega_id = e.id)
             ) AS cantidad_items
         FROM entregas e
         INNER JOIN obras o ON o.id = e.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE 1 = 1",
    );
    aplicar_filtros_entregas(&mut data_qb, &query);
    data_qb.push(" ORDER BY e.fecha_entrega DESC, e.id DESC LIMIT ");
    data_qb.push_bind(i64::from(page_size));
    data_qb.push(" OFFSET ");
    data_qb.push_bind(offset);

    let rows: Vec<EntregaListaRow> = data_qb.build_query_as().fetch_all(&state.pool()).await?;
    Ok(Json(PaginaRespuesta {
        total,
        items: rows.into_iter().map(EntregaListaItem::from).collect(),
        page,
        page_size,
    }))
}

fn aplicar_filtros_entregas(qb: &mut QueryBuilder<'_, Sqlite>, query: &EntregasQuery) {
    if let Some(obra_id) = query.obra_id {
        qb.push(" AND e.obra_id = ");
        qb.push_bind(obra_id);
    }
    if let Some(desde) = normalizar_opcional(query.fecha_desde.as_deref()) {
        qb.push(" AND e.fecha_entrega >= ");
        qb.push_bind(desde);
    }
    if let Some(hasta) = normalizar_opcional(query.fecha_hasta.as_deref()) {
        qb.push(" AND e.fecha_entrega <= ");
        qb.push_bind(hasta);
    }
    if let Some(texto) = normalizar_opcional(query.q.as_deref()) {
        let norm = crate::search::normalize_query(&texto);
        let patron = format!("%{norm}%");
        qb.push(format!(
            " AND ({} LIKE ",
            crate::search::sql_norm("e.retirador_nombre")
        ));
        qb.push_bind(patron.clone());
        qb.push(" OR lower(e.retirador_dni) LIKE ");
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("COALESCE(e.observaciones, '')")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(" OR {} LIKE ", crate::search::sql_norm("o.nombre")));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("c.nombre_razon_social")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("COALESCE(c.apellido, '')")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR EXISTS (
                 SELECT 1 FROM detalles_entrega d
                 INNER JOIN productos p ON p.id = d.producto_id
                 WHERE d.entrega_id = e.id AND ({} LIKE ",
            crate::search::sql_norm("p.codigo")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("p.descripcion")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            ")) OR EXISTS (
                 SELECT 1 FROM entregas_directas ed
                 INNER JOIN productos p ON p.id = ed.producto_id
                 WHERE ed.entrega_id = e.id AND ({} LIKE ",
            crate::search::sql_norm("p.codigo")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("p.descripcion")
        ));
        qb.push_bind(patron);
        qb.push(")))");
    }
}

pub async fn obtener_entrega(
    State(state): State<AppState>,
    Path(entrega_id): Path<i64>,
) -> Result<Json<DetalleCompletoEntregaResponse>, ApiError> {
    let pool = &state.pool();
    let header_row: Option<EntregaCabeceraRow> = sqlx::query_as(
        "SELECT
             e.id,
             e.obra_id,
             o.nombre AS obra_nombre,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             c.telefono AS cliente_telefono,
             e.fecha_entrega,
             e.retirador_nombre,
             e.retirador_dni,
             e.estado,
             e.observaciones,
             e.equipo
         FROM entregas e
         INNER JOIN obras o ON o.id = e.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE e.id = ?1",
    )
    .bind(entrega_id)
    .fetch_optional(pool)
    .await?;

    let header = header_row.ok_or(DomainError::EntregaNoEncontrada(entrega_id))?;

    let det_rows: Vec<DetalleEntregaRow> = sqlx::query_as(
        "SELECT
             d.id, d.entrega_id, d.acopio_id, d.producto_id,
             p.codigo AS producto_codigo,
             p.descripcion AS producto_descripcion,
             d.cantidad_m, d.precio_apl_sin_iva_cts, d.precio_apl_con_iva_cts, d.estado
         FROM detalles_entrega d
         INNER JOIN productos p ON p.id = d.producto_id
         WHERE d.entrega_id = ?1
         ORDER BY d.id ASC",
    )
    .bind(entrega_id)
    .fetch_all(pool)
    .await?;

    let dir_rows: Vec<EntregaDirectaRow> = sqlx::query_as(
        "SELECT
             ed.id, ed.obra_id, ed.entrega_id, ed.producto_id,
             p.codigo AS producto_codigo,
             p.descripcion AS producto_descripcion,
             ed.acopio_origen_id, ed.cantidad_m,
             ed.precio_apl_sin_iva_cts, ed.precio_apl_con_iva_cts,
             ed.origen, ed.estado, ed.creado_en
         FROM entregas_directas ed
         INNER JOIN productos p ON p.id = ed.producto_id
         WHERE ed.entrega_id = ?1
         ORDER BY ed.id ASC",
    )
    .bind(entrega_id)
    .fetch_all(pool)
    .await?;

    Ok(Json(DetalleCompletoEntregaResponse {
        entrega: EntregaResponse::from(EntregaRow {
            id: header.id,
            obra_id: header.obra_id,
            fecha_entrega: header.fecha_entrega,
            retirador_nombre: header.retirador_nombre,
            retirador_dni: header.retirador_dni,
            estado: header.estado,
            observaciones: header.observaciones,
            equipo: header.equipo,
        }),
        obra_nombre: header.obra_nombre,
        cliente_nombre: header.cliente_nombre,
        cliente_telefono: header.cliente_telefono,
        detalles: det_rows
            .into_iter()
            .map(DetalleEntregaResponse::try_from)
            .collect::<Result<Vec<_>, _>>()?,
        entregas_directas: dir_rows
            .into_iter()
            .map(EntregaDirectaResponse::try_from)
            .collect::<Result<Vec<_>, _>>()?,
    }))
}

pub async fn listar_movimientos(
    State(state): State<AppState>,
    Query(query): Query<MovimientosQuery>,
) -> Result<Json<PaginaRespuesta<MovimientoListaItem>>, ApiError> {
    let page = query.page.unwrap_or(DEFAULT_PAGE).max(1);
    let page_size = query
        .page_size
        .unwrap_or(DEFAULT_PAGE_SIZE)
        .clamp(1, MAX_PAGE_SIZE);
    let offset = i64::from(page - 1) * i64::from(page_size);

    let mut count_qb: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT COUNT(*)
         FROM movimientos m
         INNER JOIN obras o ON o.id = m.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE 1 = 1",
    );
    aplicar_filtros_movimientos(&mut count_qb, &query);
    let total: i64 = count_qb
        .build_query_scalar()
        .fetch_one(&state.pool())
        .await?;

    let mut data_qb: QueryBuilder<'_, Sqlite> = QueryBuilder::new(
        "SELECT
             m.id,
             m.obra_id,
             o.nombre AS obra_nombre,
             c.id AS cliente_id,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             m.tipo,
             m.ref_entidad,
             m.ref_id,
             m.monto_cts,
             m.detalle,
             m.observaciones,
             m.fecha,
             m.estado,
             m.equipo
         FROM movimientos m
         INNER JOIN obras o ON o.id = m.obra_id
         INNER JOIN clientes c ON c.id = o.cliente_id
         WHERE 1 = 1",
    );
    aplicar_filtros_movimientos(&mut data_qb, &query);
    data_qb.push(" ORDER BY m.fecha DESC, m.id DESC LIMIT ");
    data_qb.push_bind(i64::from(page_size));
    data_qb.push(" OFFSET ");
    data_qb.push_bind(offset);

    let rows: Vec<MovimientoListaRow> = data_qb.build_query_as().fetch_all(&state.pool()).await?;
    Ok(Json(PaginaRespuesta {
        total,
        items: rows.into_iter().map(MovimientoListaItem::from).collect(),
        page,
        page_size,
    }))
}

fn aplicar_filtros_movimientos(qb: &mut QueryBuilder<'_, Sqlite>, query: &MovimientosQuery) {
    if let Some(obra_id) = query.obra_id {
        qb.push(" AND m.obra_id = ");
        qb.push_bind(obra_id);
    }
    if let Some(tipo) = normalizar_opcional(query.tipo.as_deref()) {
        qb.push(" AND m.tipo = ");
        qb.push_bind(tipo.to_ascii_uppercase());
    }
    if let Some(desde) = normalizar_opcional(query.fecha_desde.as_deref()) {
        qb.push(" AND m.fecha >= ");
        qb.push_bind(desde);
    }
    if let Some(hasta) = normalizar_opcional(query.fecha_hasta.as_deref()) {
        qb.push(" AND m.fecha <= ");
        qb.push_bind(hasta);
    }
    if let Some(texto) = normalizar_opcional(query.q.as_deref()) {
        let norm = crate::search::normalize_query(&texto);
        let patron = format!("%{norm}%");
        qb.push(format!(
            " AND ({} LIKE ",
            crate::search::sql_norm("m.detalle")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("COALESCE(m.observaciones, '')")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(" OR {} LIKE ", crate::search::sql_norm("o.nombre")));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("c.nombre_razon_social")
        ));
        qb.push_bind(patron.clone());
        qb.push(format!(
            " OR {} LIKE ",
            crate::search::sql_norm("COALESCE(c.apellido, '')")
        ));
        qb.push_bind(patron);
        qb.push(")");
    }
}
