use axum::Json;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use pedemonte_domain::{AccionBajaCliente, ClienteInput, DomainError};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

use crate::error::ApiError;
use crate::http::AppState;
use crate::obras::{ObraResponse, listar_obras_de_cliente_pool};
use crate::search::{normalize_query, sql_norm};

const DEFAULT_PAGE_SIZE: i64 = 20;
const MAX_PAGE_SIZE: i64 = 100;

#[derive(Debug, Deserialize)]
pub struct ListarClientesQuery {
    pub q: Option<String>,
    pub incluir_inactivos: Option<bool>,
    pub sort: Option<String>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ClienteResumen {
    pub id: i64,
    pub nombre_razon_social: String,
    pub apellido: Option<String>,
    pub dni_cuit: String,
    pub telefono: String,
    pub observaciones: Option<String>,
    pub activo: bool,
    pub cantidad_obras: i64,
    pub creado_en: String,
    pub actualizado_en: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ClientesPaginados {
    pub items: Vec<ClienteResumen>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ClienteDetalle {
    pub cliente: ClienteResumen,
    pub obras: Vec<ObraResponse>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoBajaCliente {
    pub accion: AccionBajaCliente,
    pub mensaje: String,
}

#[derive(FromRow)]
struct ClienteRow {
    id: i64,
    nombre_razon_social: String,
    apellido: Option<String>,
    dni_cuit: String,
    telefono: String,
    observaciones: Option<String>,
    activo: i64,
    cantidad_obras: i64,
    creado_en: String,
    actualizado_en: String,
}

impl From<ClienteRow> for ClienteResumen {
    fn from(row: ClienteRow) -> Self {
        Self {
            id: row.id,
            nombre_razon_social: row.nombre_razon_social,
            apellido: row.apellido,
            dni_cuit: row.dni_cuit,
            telefono: row.telefono,
            observaciones: row.observaciones,
            activo: row.activo != 0,
            cantidad_obras: row.cantidad_obras,
            creado_en: row.creado_en,
            actualizado_en: row.actualizado_en,
        }
    }
}

pub async fn listar_clientes(
    State(state): State<AppState>,
    Query(query): Query<ListarClientesQuery>,
) -> Result<Json<ClientesPaginados>, ApiError> {
    let page = query.page.unwrap_or(1).max(1);
    let page_size =
        i64::from(query.page_size.unwrap_or(DEFAULT_PAGE_SIZE as u32)).clamp(1, MAX_PAGE_SIZE);
    let offset = (i64::from(page) - 1) * page_size;
    let incluir_inactivos = query.incluir_inactivos.unwrap_or(false);
    let pattern = query
        .q
        .as_deref()
        .map(normalize_query)
        .filter(|s| !s.is_empty())
        .map(|s| format!("%{s}%"));

    let norm_nombre = sql_norm("c.nombre_razon_social");
    let norm_apellido = sql_norm("COALESCE(c.apellido, '')");
    let norm_full_ap = sql_norm("COALESCE(c.apellido, '') || ' ' || c.nombre_razon_social");
    let norm_full_nom = sql_norm("c.nombre_razon_social || ' ' || COALESCE(c.apellido, '')");
    let where_sql = format!(
        "WHERE (?1 = 1 OR c.activo = 1)
           AND (
               ?2 IS NULL
               OR {norm_nombre} LIKE ?2
               OR {norm_apellido} LIKE ?2
               OR {norm_full_ap} LIKE ?2
               OR {norm_full_nom} LIKE ?2
               OR lower(c.dni_cuit) LIKE ?2
           )"
    );

    let count_sql = format!("SELECT COUNT(*) FROM clientes c {where_sql}");
    let total: i64 = sqlx::query_scalar(&count_sql)
        .bind(i64::from(incluir_inactivos))
        .bind(pattern.as_deref())
        .fetch_one(&state.pool())
        .await?;

    let order_clause = match query
        .sort
        .as_deref()
        .map(|s| s.trim().to_ascii_lowercase())
        .as_deref()
    {
        Some("reciente") => "c.activo DESC, c.creado_en DESC, c.id DESC",
        Some("alfabetico") => {
            "c.activo DESC, COALESCE(c.apellido, c.nombre_razon_social) ASC, c.nombre_razon_social ASC"
        }
        Some("mas_obras") => {
            "c.activo DESC, cantidad_obras DESC, COALESCE(c.apellido, c.nombre_razon_social) ASC"
        }
        _ => {
            "c.activo DESC, COALESCE(ultima_actividad, c.actualizado_en, c.creado_en) DESC, c.id DESC"
        }
    };

    let data_sql = format!(
        "SELECT
             c.id,
             c.nombre_razon_social,
             c.apellido,
             c.dni_cuit,
             c.telefono,
             c.observaciones,
             c.activo,
             (SELECT COUNT(*) FROM obras o WHERE o.cliente_id = c.id) AS cantidad_obras,
             (
                 SELECT MAX(m.fecha)
                 FROM movimientos m
                 INNER JOIN obras o2 ON o2.id = m.obra_id
                 WHERE o2.cliente_id = c.id
             ) AS ultima_actividad,
             c.creado_en,
             c.actualizado_en
         FROM clientes c
         {where_sql}
         ORDER BY {order_clause}
         LIMIT ?3 OFFSET ?4"
    );

    let rows: Vec<ClienteRow> = sqlx::query_as(&data_sql)
        .bind(i64::from(incluir_inactivos))
        .bind(pattern.as_deref())
        .bind(page_size)
        .bind(offset)
        .fetch_all(&state.pool())
        .await?;

    Ok(Json(ClientesPaginados {
        items: rows.into_iter().map(ClienteResumen::from).collect(),
        total,
        page,
        page_size: page_size as u32,
    }))
}

pub async fn obtener_cliente(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<ClienteDetalle>, ApiError> {
    let cliente = buscar_cliente_por_id(&state.pool(), id).await?;
    let obras = listar_obras_de_cliente_pool(&state.pool(), id).await?;
    Ok(Json(ClienteDetalle { cliente, obras }))
}

pub async fn crear_cliente(
    State(state): State<AppState>,
    Json(input): Json<ClienteInput>,
) -> Result<(StatusCode, Json<ClienteResumen>), ApiError> {
    let validado = input.validar()?;

    let result = sqlx::query(
        "INSERT INTO clientes (
             nombre_razon_social,
             apellido,
             dni_cuit,
             telefono,
             observaciones,
             activo,
             creado_en,
             actualizado_en
         ) VALUES (
             ?1, ?2, ?3, ?4, ?5, 1,
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         )",
    )
    .bind(&validado.nombre_razon_social)
    .bind(validado.apellido.as_deref())
    .bind(&validado.dni_cuit)
    .bind(&validado.telefono)
    .bind(validado.observaciones.as_deref())
    .execute(&state.pool())
    .await?;

    let cliente = buscar_cliente_por_id(&state.pool(), result.last_insert_rowid()).await?;
    Ok((StatusCode::CREATED, Json(cliente)))
}

pub async fn actualizar_cliente(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<ClienteInput>,
) -> Result<Json<ClienteResumen>, ApiError> {
    let validado = input.validar()?;

    let result = sqlx::query(
        "UPDATE clientes
         SET nombre_razon_social = ?1,
             apellido = ?2,
             dni_cuit = ?3,
             telefono = ?4,
             observaciones = ?5,
             actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?6",
    )
    .bind(&validado.nombre_razon_social)
    .bind(validado.apellido.as_deref())
    .bind(&validado.dni_cuit)
    .bind(&validado.telefono)
    .bind(validado.observaciones.as_deref())
    .bind(id)
    .execute(&state.pool())
    .await?;

    if result.rows_affected() == 0 {
        return Err(DomainError::ClienteNoEncontrado(id).into());
    }

    let cliente = buscar_cliente_por_id(&state.pool(), id).await?;
    Ok(Json(cliente))
}

pub async fn dar_de_baja_cliente(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<ResultadoBajaCliente>, ApiError> {
    // BEGIN IMMEDIATE evita carreras entre el conteo de obras y la eliminación física.
    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;

    let existe: Option<i64> = sqlx::query_scalar("SELECT id FROM clientes WHERE id = ?1")
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?;
    if existe.is_none() {
        return Err(DomainError::ClienteNoEncontrado(id).into());
    }

    let cantidad_obras: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM obras WHERE cliente_id = ?1")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;

    let resultado = if cantidad_obras == 0 {
        sqlx::query("DELETE FROM clientes WHERE id = ?1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
        ResultadoBajaCliente {
            accion: AccionBajaCliente::EliminacionFisica,
            mensaje: "El cliente no tenía obras asociadas y fue eliminado permanentemente"
                .to_owned(),
        }
    } else {
        sqlx::query(
            "UPDATE clientes
             SET activo = 0,
                 actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
             WHERE id = ?1",
        )
        .bind(id)
        .execute(&mut *tx)
        .await?;
        ResultadoBajaCliente {
            accion: AccionBajaCliente::BajaLogica,
            mensaje: "El cliente quedó inactivo y se conservó todo su historial".to_owned(),
        }
    };

    tx.commit().await?;
    Ok(Json(resultado))
}

pub async fn reactivar_cliente(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<ClienteResumen>, ApiError> {
    let result = sqlx::query(
        "UPDATE clientes
         SET activo = 1,
             actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?1",
    )
    .bind(id)
    .execute(&state.pool())
    .await?;

    if result.rows_affected() == 0 {
        return Err(DomainError::ClienteNoEncontrado(id).into());
    }

    let cliente = buscar_cliente_por_id(&state.pool(), id).await?;
    Ok(Json(cliente))
}

pub async fn buscar_cliente_por_id(pool: &SqlitePool, id: i64) -> Result<ClienteResumen, ApiError> {
    let row: Option<ClienteRow> = sqlx::query_as(
        "SELECT
             c.id,
             c.nombre_razon_social,
             c.apellido,
             c.dni_cuit,
             c.telefono,
             c.observaciones,
             c.activo,
             (SELECT COUNT(*) FROM obras o WHERE o.cliente_id = c.id) AS cantidad_obras,
             c.creado_en,
             c.actualizado_en
         FROM clientes c
         WHERE c.id = ?1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    match row {
        Some(r) => Ok(ClienteResumen::from(r)),
        None => Err(DomainError::ClienteNoEncontrado(id).into()),
    }
}
