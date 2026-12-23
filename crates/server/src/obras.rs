use axum::Json;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use pedemonte_domain::{DomainError, EstadoObra, ObraInput};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

use crate::error::ApiError;
use crate::http::AppState;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ObraResponse {
    pub id: i64,
    pub cliente_id: i64,
    pub nombre: String,
    pub direccion: String,
    pub observaciones: Option<String>,
    pub estado: EstadoObra,
    pub creado_en: String,
    pub actualizado_en: String,
}

#[derive(FromRow)]
struct ObraRow {
    id: i64,
    cliente_id: i64,
    nombre: String,
    direccion: String,
    observaciones: Option<String>,
    estado: String,
    creado_en: String,
    actualizado_en: String,
}

impl TryFrom<ObraRow> for ObraResponse {
    type Error = DomainError;

    fn try_from(row: ObraRow) -> Result<Self, Self::Error> {
        Ok(Self {
            id: row.id,
            cliente_id: row.cliente_id,
            nombre: row.nombre,
            direccion: row.direccion,
            observaciones: row.observaciones,
            estado: EstadoObra::try_from(row.estado.as_str())?,
            creado_en: row.creado_en,
            actualizado_en: row.actualizado_en,
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, FromRow)]
pub struct ObraSelectorItem {
    pub id: i64,
    pub cliente_id: i64,
    pub cliente_nombre: String,
    pub nombre: String,
    pub estado: String,
}

pub async fn listar_obras_selector(
    State(state): State<AppState>,
) -> Result<Json<Vec<ObraSelectorItem>>, ApiError> {
    let items: Vec<ObraSelectorItem> = sqlx::query_as(
        "SELECT
             o.id,
             o.cliente_id,
             CASE
                 WHEN c.apellido IS NULL OR trim(c.apellido) = '' THEN c.nombre_razon_social
                 ELSE c.apellido || ', ' || c.nombre_razon_social
             END AS cliente_nombre,
             o.nombre,
             o.estado
         FROM obras o
         INNER JOIN clientes c ON c.id = o.cliente_id
         ORDER BY
             CASE o.estado WHEN 'ACTIVA' THEN 0 WHEN 'FINALIZADA' THEN 1 ELSE 2 END,
             o.nombre ASC,
             o.id ASC",
    )
    .fetch_all(&state.pool())
    .await?;

    Ok(Json(items))
}

pub async fn listar_obras_de_cliente(
    State(state): State<AppState>,
    Path(cliente_id): Path<i64>,
) -> Result<Json<Vec<ObraResponse>>, ApiError> {
    let existe: Option<i64> = sqlx::query_scalar("SELECT id FROM clientes WHERE id = ?1")
        .bind(cliente_id)
        .fetch_optional(&state.pool())
        .await?;
    if existe.is_none() {
        return Err(DomainError::ClienteNoEncontrado(cliente_id).into());
    }

    let obras = listar_obras_de_cliente_pool(&state.pool(), cliente_id).await?;
    Ok(Json(obras))
}

pub async fn crear_obra(
    State(state): State<AppState>,
    Path(cliente_id): Path<i64>,
    Json(input): Json<ObraInput>,
) -> Result<(StatusCode, Json<ObraResponse>), ApiError> {
    let validada = input.validar()?;

    let activo: Option<i64> = sqlx::query_scalar("SELECT activo FROM clientes WHERE id = ?1")
        .bind(cliente_id)
        .fetch_optional(&state.pool())
        .await?;

    match activo {
        None => return Err(DomainError::ClienteNoEncontrado(cliente_id).into()),
        Some(0) => return Err(DomainError::ClienteInactivo(cliente_id).into()),
        Some(_) => {}
    }

    let result = sqlx::query(
        "INSERT INTO obras (
             cliente_id,
             nombre,
             direccion,
             observaciones,
             estado,
             creado_en,
             actualizado_en
         ) VALUES (
             ?1, ?2, ?3, ?4, ?5,
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         )",
    )
    .bind(cliente_id)
    .bind(&validada.nombre)
    .bind(&validada.direccion)
    .bind(validada.observaciones.as_deref())
    .bind(validada.estado.as_str())
    .execute(&state.pool())
    .await?;

    let obra = buscar_obra_por_id(&state.pool(), result.last_insert_rowid()).await?;
    Ok((StatusCode::CREATED, Json(obra)))
}

pub async fn actualizar_obra(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<ObraInput>,
) -> Result<Json<ObraResponse>, ApiError> {
    let validada = input.validar()?;

    let result = sqlx::query(
        "UPDATE obras
         SET nombre = ?1,
             direccion = ?2,
             observaciones = ?3,
             estado = ?4,
             actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?5",
    )
    .bind(&validada.nombre)
    .bind(&validada.direccion)
    .bind(validada.observaciones.as_deref())
    .bind(validada.estado.as_str())
    .bind(id)
    .execute(&state.pool())
    .await?;

    if result.rows_affected() == 0 {
        return Err(DomainError::ObraNoEncontrada(id).into());
    }

    let obra = buscar_obra_por_id(&state.pool(), id).await?;
    Ok(Json(obra))
}

pub async fn listar_obras_de_cliente_pool(
    pool: &SqlitePool,
    cliente_id: i64,
) -> Result<Vec<ObraResponse>, ApiError> {
    let rows: Vec<ObraRow> = sqlx::query_as(
        "SELECT id, cliente_id, nombre, direccion, observaciones, estado, creado_en, actualizado_en
         FROM obras
         WHERE cliente_id = ?1
         ORDER BY
             CASE estado WHEN 'ACTIVA' THEN 0 WHEN 'FINALIZADA' THEN 1 ELSE 2 END,
             id DESC",
    )
    .bind(cliente_id)
    .fetch_all(pool)
    .await?;

    rows.into_iter()
        .map(ObraResponse::try_from)
        .collect::<Result<Vec<_>, _>>()
        .map_err(ApiError::from)
}

async fn buscar_obra_por_id(pool: &SqlitePool, id: i64) -> Result<ObraResponse, ApiError> {
    let row: Option<ObraRow> = sqlx::query_as(
        "SELECT id, cliente_id, nombre, direccion, observaciones, estado, creado_en, actualizado_en
         FROM obras
         WHERE id = ?1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    match row {
        Some(r) => Ok(ObraResponse::try_from(r)?),
        None => Err(DomainError::ObraNoEncontrada(id).into()),
    }
}
