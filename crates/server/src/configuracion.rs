use axum::Json;
use axum::extract::State;
use pedemonte_domain::validar_campo_obligatorio;
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

use crate::error::ApiError;
use crate::http::AppState;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, FromRow)]
pub struct ConfiguracionNegocio {
    pub nombre_comercial: String,
    pub direccion: String,
    pub telefono: String,
    pub cuit: String,
    pub email: String,
    pub carpeta_backups: String,
    pub frecuencia_backup: String,
    pub actualizado_en: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ActualizarConfiguracionRequest {
    pub nombre_comercial: String,
    pub direccion: String,
    pub telefono: String,
    pub cuit: String,
    pub email: String,
    pub carpeta_backups: String,
    pub frecuencia_backup: String,
}

pub async fn obtener_configuracion_pool(
    pool: &SqlitePool,
) -> Result<ConfiguracionNegocio, ApiError> {
    let row: ConfiguracionNegocio = sqlx::query_as(
        "SELECT nombre_comercial, direccion, telefono, cuit, email,
                carpeta_backups, frecuencia_backup, actualizado_en
         FROM configuracion_negocio
         WHERE id = 1",
    )
    .fetch_one(pool)
    .await?;
    Ok(row)
}

pub async fn obtener_configuracion(
    State(state): State<AppState>,
) -> Result<Json<ConfiguracionNegocio>, ApiError> {
    let cfg = obtener_configuracion_pool(&state.pool()).await?;
    Ok(Json(cfg))
}

pub async fn actualizar_configuracion(
    State(state): State<AppState>,
    Json(req): Json<ActualizarConfiguracionRequest>,
) -> Result<Json<ConfiguracionNegocio>, ApiError> {
    let nombre_comercial =
        validar_campo_obligatorio("nombre_comercial", &req.nombre_comercial)?.to_owned();
    let direccion = validar_campo_obligatorio("direccion", &req.direccion)?.to_owned();
    let telefono = validar_campo_obligatorio("telefono", &req.telefono)?.to_owned();
    let cuit = validar_campo_obligatorio("cuit", &req.cuit)?.to_owned();
    let email = validar_campo_obligatorio("email", &req.email)?.to_owned();
    let carpeta_backups =
        validar_campo_obligatorio("carpeta_backups", &req.carpeta_backups)?.to_owned();
    let frecuencia_backup = validar_campo_obligatorio("frecuencia_backup", &req.frecuencia_backup)?
        .to_ascii_uppercase();

    sqlx::query(
        "UPDATE configuracion_negocio
         SET nombre_comercial = ?1,
             direccion = ?2,
             telefono = ?3,
             cuit = ?4,
             email = ?5,
             carpeta_backups = ?6,
             frecuencia_backup = ?7,
             actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = 1",
    )
    .bind(&nombre_comercial)
    .bind(&direccion)
    .bind(&telefono)
    .bind(&cuit)
    .bind(&email)
    .bind(&carpeta_backups)
    .bind(&frecuencia_backup)
    .execute(&state.pool())
    .await?;

    let updated = obtener_configuracion_pool(&state.pool()).await?;
    Ok(Json(updated))
}
