use std::collections::HashSet;
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::str::FromStr;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::Json;
use axum::body::Body;
use axum::extract::{Path as AxumPath, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::SqlitePool;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use tracing::{error, info, warn};

use crate::db::init_pool;
use crate::http::AppState;

const KEEP_DAILY_BACKUPS: usize = 14;
const KEEP_WEEKLY_BACKUPS: usize = 8;
const EXPECTED_SCHEMA_NUM: i64 = 3;

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::FromRow)]
pub struct RegistroBackupItem {
    pub id: i64,
    pub ruta_archivo: String,
    pub nombre_archivo: String,
    pub tamano_bytes: i64,
    pub sha256: String,
    pub version_esquema: String,
    pub tipo: String,
    pub estado: String,
    pub detalle_error: Option<String>,
    pub fecha_hora: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ListadoBackupsResponse {
    pub items: Vec<RegistroBackupItem>,
    pub carpeta_backups: String,
    pub ultimo_backup_ok: Option<String>,
    pub alerta_sin_backup_reciente: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResultadoRestauracion {
    pub mensaje: String,
    pub backup_emergencia_id: i64,
    pub schema_version: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct EliminarBackupsPayload {
    pub ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResultadoEliminarBackups {
    pub eliminados: usize,
    pub mensaje: String,
}

struct MaintenanceGuard {
    state: AppState,
}

impl MaintenanceGuard {
    fn acquire(state: AppState) -> Self {
        state.set_maintenance(true);
        Self { state }
    }
}

impl Drop for MaintenanceGuard {
    fn drop(&mut self) {
        self.state.set_maintenance(false);
    }
}

#[must_use]
pub fn sqlite_path_from_url(database_url: &str) -> Option<PathBuf> {
    let trimmed = database_url.trim();
    if trimmed.contains(":memory:") || trimmed.contains("mode=memory") {
        return None;
    }
    let without_scheme = trimmed
        .strip_prefix("sqlite://")
        .or_else(|| trimmed.strip_prefix("sqlite:"))?;
    let path_only = without_scheme.split('?').next().unwrap_or(without_scheme);
    if path_only.is_empty() {
        return None;
    }
    Some(PathBuf::from(path_only))
}

/// Calcula el hash SHA-256 en hexadecimal minúscula leyendo el archivo en bloques.
pub fn calcular_sha256_archivo(path: &Path) -> Result<String, String> {
    let mut file = File::open(path).map_err(|err| format!("No se pudo abrir el archivo: {err}"))?;
    let mut hasher = Sha256::new();
    let mut buffer = [0_u8; 65_536];
    loop {
        let read = file
            .read(&mut buffer)
            .map_err(|err| format!("Error al leer el archivo: {err}"))?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    let digest = hasher.finalize();
    let mut out = String::with_capacity(64);
    for byte in digest {
        out.push_str(&format!("{byte:02x}"));
    }
    Ok(out)
}

fn sidecar_sha256_path(backup_path: &Path) -> PathBuf {
    let mut os = backup_path.as_os_str().to_os_string();
    os.push(".sha256");
    PathBuf::from(os)
}

fn read_sidecar_sha256(backup_path: &Path) -> Option<String> {
    let content = fs::read_to_string(sidecar_sha256_path(backup_path)).ok()?;
    content
        .split_whitespace()
        .next()
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| s.len() == 64)
}

fn format_sqlite_literal(path: &Path) -> String {
    let normalized = path.to_string_lossy().replace('\\', "/");
    normalized.replace('\'', "''")
}

fn file_name_of(path_str: &str) -> String {
    Path::new(path_str)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| path_str.to_owned())
}

fn unique_suffix() -> String {
    use std::sync::atomic::{AtomicU64, Ordering};
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let seq = COUNTER.fetch_add(1, Ordering::Relaxed);
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.subsec_millis())
        .unwrap_or(0);
    format!("{nanos:03}-{seq}")
}

/// Verifica existencia, tamaño, checksum SHA-256, `integrity_check`, `foreign_key_check` y versión de esquema.
pub async fn validar_backup_sqlite(
    path: &Path,
    expected_sha256: Option<&str>,
) -> Result<(String, String), String> {
    let meta = fs::metadata(path)
        .map_err(|err| format!("No se pudo acceder al archivo de backup: {err}"))?;
    if !meta.is_file() || meta.len() == 0 {
        return Err("El archivo de backup está vacío o no es válido.".to_owned());
    }

    let computed = calcular_sha256_archivo(path)?;
    let expected = expected_sha256
        .map(|s| s.trim().to_ascii_lowercase())
        .or_else(|| read_sidecar_sha256(path));
    if let Some(exp) = expected
        && !exp.is_empty()
        && computed != exp
    {
        return Err(
            "El checksum SHA-256 no coincide. El archivo puede estar dañado o alterado.".to_owned(),
        );
    }

    let url = format!("sqlite://{}", path.to_string_lossy().replace('\\', "/"));
    let options = SqliteConnectOptions::from_str(&url)
        .map_err(|err| format!("Ruta de backup inválida: {err}"))?
        .read_only(true);
    let check_pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .map_err(|err| format!("No se pudo abrir el backup como SQLite válido: {err}"))?;

    let integrity: String = sqlx::query_scalar("PRAGMA integrity_check;")
        .fetch_one(&check_pool)
        .await
        .map_err(|err| format!("Falló la verificación estructural del backup: {err}"))?;
    if !integrity.eq_ignore_ascii_case("ok") {
        check_pool.close().await;
        return Err(format!("El backup falló integrity_check: {integrity}"));
    }

    let fk_errors: Vec<sqlx::sqlite::SqliteRow> = sqlx::query("PRAGMA foreign_key_check;")
        .fetch_all(&check_pool)
        .await
        .map_err(|err| format!("Falló la verificación de claves foráneas: {err}"))?;
    if !fk_errors.is_empty() {
        check_pool.close().await;
        return Err(format!(
            "El backup presenta {} inconsistencias referenciales.",
            fk_errors.len()
        ));
    }

    let schema_num: Option<i64> =
        sqlx::query_scalar("SELECT MAX(version) FROM _sqlx_migrations WHERE success = 1")
            .fetch_one(&check_pool)
            .await
            .map_err(|err| {
                format!("El backup no contiene historial de migraciones válido: {err}")
            })?;
    check_pool.close().await;

    let version = schema_num.unwrap_or(0);
    if version > EXPECTED_SCHEMA_NUM {
        return Err(format!(
            "El backup pertenece a un esquema más nuevo ({version:04}) que el servidor actual ({EXPECTED_SCHEMA_NUM:04})."
        ));
    }

    Ok((computed, format!("{version:04}")))
}

async fn resolve_backup_dir(pool: &SqlitePool, data_dir: &Path) -> Result<PathBuf, String> {
    let configured: Option<String> =
        sqlx::query_scalar("SELECT carpeta_backups FROM configuracion_negocio WHERE id = 1")
            .fetch_optional(pool)
            .await
            .map_err(|err| format!("No se pudo leer carpeta de backups: {err}"))?;

    let raw = configured
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "backups".to_owned());

    let candidate = PathBuf::from(&raw);
    let resolved = if candidate.is_absolute() {
        candidate
    } else {
        data_dir.join(candidate)
    };
    fs::create_dir_all(&resolved).map_err(|err| {
        format!(
            "No se pudo crear la carpeta de backups '{}': {err}",
            resolved.display()
        )
    })?;
    Ok(resolved)
}

async fn current_timestamp_sqlite(pool: &SqlitePool) -> (String, String) {
    let pair: Option<(String, String)> = sqlx::query_as(
        "SELECT strftime('%Y-%m-%d_%H%M%S', 'now', 'localtime'), strftime('%Y-%m-%dT%H:%M:%SZ', 'now')",
    )
    .fetch_optional(pool)
    .await
    .ok()
    .flatten();

    pair.unwrap_or_else(|| {
        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        (format!("{secs}"), format!("{secs}"))
    })
}

/// Crea un backup en caliente usando `VACUUM INTO`, guarda `.sha256`, valida integridad y registra el resultado.
pub async fn crear_backup(
    pool: &SqlitePool,
    data_dir: &Path,
    tipo: &str,
) -> Result<RegistroBackupItem, String> {
    let backup_dir = resolve_backup_dir(pool, data_dir).await?;
    let (file_stamp, iso_now) = current_timestamp_sqlite(pool).await;
    let tipo_slug = tipo.to_ascii_lowercase().replace('_', "-");
    let unique_file = format!(
        "pedemonte-bkp-{file_stamp}-{tipo_slug}-v{}-{}.db",
        crate::APP_VERSION,
        unique_suffix()
    );
    let dest_path = backup_dir.join(&unique_file);
    let dest_str = dest_path.to_string_lossy().into_owned();

    let vacuum_sql = format!("VACUUM INTO '{}';", format_sqlite_literal(&dest_path));
    if let Err(err) = sqlx::query(&vacuum_sql).execute(pool).await {
        let msg = format!("Error al ejecutar VACUUM INTO: {err}");
        let _ = registrar_backup_error(pool, &dest_str, tipo, &msg, &iso_now).await;
        return Err(msg);
    }

    let validation = validar_backup_sqlite(&dest_path, None).await;
    let (sha256, schema_version) = match validation {
        Ok(res) => res,
        Err(err) => {
            let _ = fs::remove_file(&dest_path);
            let _ = registrar_backup_error(pool, &dest_str, tipo, &err, &iso_now).await;
            return Err(err);
        }
    };

    let sidecar = sidecar_sha256_path(&dest_path);
    let _ = fs::write(&sidecar, format!("{sha256}  {unique_file}\n"));

    let size_bytes = fs::metadata(&dest_path)
        .map(|m| i64::try_from(m.len()).unwrap_or(i64::MAX))
        .unwrap_or(0);

    let id: i64 = sqlx::query_scalar(
        "INSERT INTO registros_backup (ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora)
         VALUES (?, ?, ?, ?, ?, 'OK', NULL, ?)
         RETURNING id",
    )
    .bind(&dest_str)
    .bind(size_bytes)
    .bind(&sha256)
    .bind(&schema_version)
    .bind(tipo)
    .bind(&iso_now)
    .fetch_one(pool)
    .await
    .map_err(|err| format!("No se pudo registrar el backup en base de datos: {err}"))?;

    if tipo == "AUTOMATICO_DIARIO"
        && let Err(err) = rotar_backups_antiguos(pool).await
    {
        warn!("No se pudo rotar backups antiguos: {err}");
    }

    Ok(RegistroBackupItem {
        id,
        ruta_archivo: dest_str,
        nombre_archivo: unique_file,
        tamano_bytes: size_bytes,
        sha256,
        version_esquema: schema_version,
        tipo: tipo.to_owned(),
        estado: "OK".to_owned(),
        detalle_error: None,
        fecha_hora: iso_now,
    })
}

async fn registrar_backup_error(
    pool: &SqlitePool,
    ruta: &str,
    tipo: &str,
    detalle: &str,
    iso_now: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "INSERT INTO registros_backup (ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora)
         VALUES (?, 0, '', ?, ?, 'ERROR', ?, ?)",
    )
    .bind(ruta)
    .bind(crate::SCHEMA_VERSION)
    .bind(tipo)
    .bind(detalle)
    .bind(iso_now)
    .execute(pool)
    .await?;
    Ok(())
}

/// Conserva los últimos 14 backups `AUTOMATICO_DIARIO` más 1 semanal de las últimas 8 semanas.
/// Nunca elimina `PRE_UPDATE`, `PRE_RESTORE` ni `MANUAL`.
pub async fn rotar_backups_antiguos(pool: &SqlitePool) -> Result<usize, String> {
    let rows: Vec<(i64, String, String)> = sqlx::query_as(
        "SELECT id, ruta_archivo, COALESCE(strftime('%Y-%W', fecha_hora), substr(fecha_hora, 1, 10))
         FROM registros_backup
         WHERE tipo = 'AUTOMATICO_DIARIO' AND estado = 'OK'
         ORDER BY fecha_hora DESC, id DESC",
    )
    .fetch_all(pool)
    .await
    .map_err(|err| format!("Error al listar backups para rotación: {err}"))?;

    let mut kept_weeks: HashSet<String> = HashSet::new();
    let mut to_remove: Vec<(i64, String)> = Vec::new();

    for (idx, (id, ruta, week_key)) in rows.into_iter().enumerate() {
        if idx < KEEP_DAILY_BACKUPS {
            kept_weeks.insert(week_key);
            continue;
        }
        if kept_weeks.len() < KEEP_WEEKLY_BACKUPS && !kept_weeks.contains(&week_key) {
            kept_weeks.insert(week_key);
            continue;
        }
        to_remove.push((id, ruta));
    }

    let mut removed = 0_usize;
    for (id, ruta) in to_remove {
        let p = Path::new(&ruta);
        let _ = fs::remove_file(p);
        let _ = fs::remove_file(sidecar_sha256_path(p));
        let _ = sqlx::query("DELETE FROM registros_backup WHERE id = ?")
            .bind(id)
            .execute(pool)
            .await;
        removed += 1;
    }

    Ok(removed)
}

/// Si la base existente tiene migraciones pendientes, genera un backup `PRE_UPDATE` antes de migrar.
pub async fn backup_pre_migracion_si_necesario(
    database_url: &str,
    data_dir: &Path,
) -> Result<(), String> {
    let Some(db_path) = sqlite_path_from_url(database_url) else {
        return Ok(());
    };
    if !db_path.exists() {
        return Ok(());
    }

    let ro_url = format!("sqlite://{}", db_path.to_string_lossy().replace('\\', "/"));
    let options = SqliteConnectOptions::from_str(&ro_url)
        .map_err(|err| format!("URL de base de datos inválida: {err}"))?
        .read_only(true);
    let Ok(pool) = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
    else {
        return Ok(());
    };

    let has_table: Option<i64> = sqlx::query_scalar(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'registros_backup' LIMIT 1",
    )
    .fetch_optional(&pool)
    .await
    .ok()
    .flatten();
    if has_table.is_none() {
        pool.close().await;
        return Ok(());
    }

    let current: Option<i64> =
        sqlx::query_scalar("SELECT MAX(version) FROM _sqlx_migrations WHERE success = 1")
            .fetch_one(&pool)
            .await
            .ok()
            .flatten();
    pool.close().await;

    if let Some(ver) = current
        && ver < EXPECTED_SCHEMA_NUM
    {
        info!("Esquema anterior detectado ({ver:04}); generando backup PRE_UPDATE");
        let rw_options = SqliteConnectOptions::from_str(&ro_url)
            .map_err(|err| format!("URL inválida para backup previo: {err}"))?;
        let rw_pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect_with(rw_options)
            .await
            .map_err(|err| format!("No se pudo abrir base para backup previo: {err}"))?;
        let res = crear_backup(&rw_pool, data_dir, "PRE_UPDATE").await;
        rw_pool.close().await;
        res?;
    }

    Ok(())
}

/// Inicia una tarea en segundo plano que verifica al arranque y cada hora si falta el backup diario.
pub fn iniciar_planificador_backups(state: AppState) {
    tokio::spawn(async move {
        loop {
            let pool = state.pool();
            let missing_today: bool = sqlx::query_scalar(
                "SELECT COUNT(*) = 0
                 FROM registros_backup
                 WHERE tipo = 'AUTOMATICO_DIARIO'
                   AND estado = 'OK'
                   AND date(fecha_hora) = date('now')",
            )
            .fetch_one(&pool)
            .await
            .unwrap_or(false);

            if missing_today && !state.is_maintenance() {
                match crear_backup(&pool, state.data_dir(), "AUTOMATICO_DIARIO").await {
                    Ok(bkp) => info!("Backup diario automático creado: {}", bkp.nombre_archivo),
                    Err(err) => error!("Error en backup diario automático: {err}"),
                }
            }

            tokio::time::sleep(Duration::from_secs(3600)).await;
        }
    });
}

#[derive(sqlx::FromRow)]
struct BackupRow {
    id: i64,
    ruta_archivo: String,
    tamano_bytes: i64,
    sha256: String,
    version_esquema: String,
    tipo: String,
    estado: String,
    detalle_error: Option<String>,
    fecha_hora: String,
}

async fn load_backup_items(pool: &SqlitePool) -> Result<Vec<RegistroBackupItem>, sqlx::Error> {
    let rows: Vec<BackupRow> = sqlx::query_as(
        "SELECT id, ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora
         FROM registros_backup
         ORDER BY fecha_hora DESC, id DESC
         LIMIT 50",
    )
    .fetch_all(pool)
    .await?;

    Ok(rows
        .into_iter()
        .map(|row| RegistroBackupItem {
            id: row.id,
            nombre_archivo: file_name_of(&row.ruta_archivo),
            ruta_archivo: row.ruta_archivo,
            tamano_bytes: row.tamano_bytes,
            sha256: row.sha256,
            version_esquema: row.version_esquema,
            tipo: row.tipo,
            estado: row.estado,
            detalle_error: row.detalle_error,
            fecha_hora: row.fecha_hora,
        })
        .collect())
}

pub async fn listar_backups_handler(
    State(state): State<AppState>,
) -> Result<Json<ListadoBackupsResponse>, (StatusCode, Json<serde_json::Value>)> {
    let pool = state.pool();
    let items = load_backup_items(&pool).await.map_err(|err| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": format!("Error al consultar backups: {err}") })),
        )
    })?;

    let carpeta_backups = resolve_backup_dir(&pool, state.data_dir())
        .await
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| "backups".to_owned());

    let ultimo_backup_ok = items
        .iter()
        .find(|i| i.estado == "OK")
        .map(|i| i.fecha_hora.clone());

    let reciente: bool = sqlx::query_scalar(
        "SELECT COUNT(*) > 0
         FROM registros_backup
         WHERE estado = 'OK'
           AND datetime(fecha_hora) >= datetime('now', '-24 hours')",
    )
    .fetch_one(&pool)
    .await
    .unwrap_or(false);

    Ok(Json(ListadoBackupsResponse {
        items,
        carpeta_backups,
        ultimo_backup_ok,
        alerta_sin_backup_reciente: !reciente,
    }))
}

pub async fn crear_backup_manual_handler(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<RegistroBackupItem>), (StatusCode, Json<serde_json::Value>)> {
    let pool = state.pool();
    let item = crear_backup(&pool, state.data_dir(), "MANUAL")
        .await
        .map_err(|err| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "error": err })),
            )
        })?;
    Ok((StatusCode::CREATED, Json(item)))
}

pub async fn descargar_backup_handler(
    State(state): State<AppState>,
    AxumPath(id): AxumPath<i64>,
) -> Result<Response, (StatusCode, Json<serde_json::Value>)> {
    let pool = state.pool();
    let row: Option<(String, String)> =
        sqlx::query_as("SELECT ruta_archivo, estado FROM registros_backup WHERE id = ?")
            .bind(id)
            .fetch_optional(&pool)
            .await
            .map_err(|err| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "error": err.to_string() })),
                )
            })?;

    let Some((ruta, estado)) = row else {
        return Err((
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "error": "Backup no encontrado." })),
        ));
    };
    if estado != "OK" {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(
                serde_json::json!({ "error": "El backup seleccionado no está en estado válido." }),
            ),
        ));
    }

    let path = Path::new(&ruta);
    let bytes = fs::read(path).map_err(|err| {
        (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "error": format!("No se encontró el archivo de backup: {err}") })),
        )
    })?;
    let filename = file_name_of(&ruta);
    let disposition = HeaderValue::from_str(&format!("attachment; filename=\"{filename}\""))
        .unwrap_or_else(|_| HeaderValue::from_static("attachment; filename=\"backup.db\""));

    Ok((
        [
            (
                header::CONTENT_TYPE,
                HeaderValue::from_static("application/octet-stream"),
            ),
            (header::CONTENT_DISPOSITION, disposition),
        ],
        Body::from(bytes),
    )
        .into_response())
}

async fn remove_wal_sidecars(db_path: &Path) -> Result<(), String> {
    for suffix in ["-wal", "-shm"] {
        let mut os = db_path.as_os_str().to_os_string();
        os.push(suffix);
        let sidecar = PathBuf::from(os);
        if !sidecar.exists() {
            continue;
        }
        let mut last_err = String::new();
        for attempt in 0..10 {
            match fs::remove_file(&sidecar) {
                Ok(()) => {
                    last_err.clear();
                    break;
                }
                Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
                    last_err.clear();
                    break;
                }
                Err(err) => {
                    last_err = err.to_string();
                    tokio::time::sleep(Duration::from_millis(60 * (attempt + 1))).await;
                }
            }
        }
        if !last_err.is_empty() && sidecar.exists() {
            return Err(format!(
                "No se pudo eliminar archivo temporal SQLite '{}': {last_err}",
                sidecar.display()
            ));
        }
    }
    Ok(())
}

pub async fn restaurar_backup_handler(
    State(state): State<AppState>,
    AxumPath(id): AxumPath<i64>,
) -> Result<Json<ResultadoRestauracion>, (StatusCode, Json<serde_json::Value>)> {
    let Some(db_url) = state.db_url().map(str::to_owned) else {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "error": "La restauración requiere una base de datos alojada en archivo."
            })),
        ));
    };
    let Some(active_db_path) = sqlite_path_from_url(&db_url) else {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "error": "La restauración no está disponible para bases de datos en memoria."
            })),
        ));
    };

    let current_pool = state.pool();
    let row: Option<(String, String, String)> =
        sqlx::query_as("SELECT ruta_archivo, sha256, estado FROM registros_backup WHERE id = ?")
            .bind(id)
            .fetch_optional(&current_pool)
            .await
            .map_err(|err| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "error": err.to_string() })),
                )
            })?;

    let Some((ruta, expected_sha, estado)) = row else {
        return Err((
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "error": "Backup no encontrado." })),
        ));
    };
    if estado != "OK" {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "Solo se pueden restaurar backups válidos (OK)." })),
        ));
    }

    let backup_path = PathBuf::from(&ruta);
    let (_verified_sha, verified_schema) = validar_backup_sqlite(&backup_path, Some(&expected_sha))
        .await
        .map_err(|err| {
            (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "error": err })),
            )
        })?;

    let _guard = MaintenanceGuard::acquire(state.clone());

    let emergency = crear_backup(&current_pool, state.data_dir(), "PRE_RESTORE")
        .await
        .map_err(|err| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "error": format!("No se pudo crear la copia de emergencia previa: {err}")
                })),
            )
        })?;
    let emergency_path = PathBuf::from(&emergency.ruta_archivo);

    // Conservar todos los registros de backups conocidos (incluidos los creados después del punto restaurado y PRE_RESTORE).
    let backup_history_snapshot: Vec<BackupRow> = sqlx::query_as(
        "SELECT id, ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora
         FROM registros_backup
         ORDER BY id ASC",
    )
    .fetch_all(&current_pool)
    .await
    .unwrap_or_default();

    let _ = sqlx::query("PRAGMA wal_checkpoint(TRUNCATE);")
        .execute(&current_pool)
        .await;
    current_pool.close().await;

    let sidecar_res = remove_wal_sidecars(&active_db_path).await;
    let copy_res = match sidecar_res {
        Ok(()) => copy_with_retry(&backup_path, &active_db_path).await,
        Err(err) => Err(err),
    };
    let reopen_res = match copy_res {
        Ok(()) => init_pool(&db_url).await.map_err(|err| err.to_string()),
        Err(err) => Err(err),
    };

    let new_pool = match reopen_res {
        Ok(pool) => {
            let integrity: Result<String, sqlx::Error> =
                sqlx::query_scalar("PRAGMA integrity_check;")
                    .fetch_one(&pool)
                    .await;
            match integrity {
                Ok(msg) if msg.eq_ignore_ascii_case("ok") => pool,
                other => {
                    pool.close().await;
                    let _ =
                        rollback_from_emergency(&emergency_path, &active_db_path, &db_url, &state)
                            .await;
                    return Err((
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(serde_json::json!({
                            "error": format!("La verificación posterior falló y se revirtió al estado previo: {other:?}")
                        })),
                    ));
                }
            }
        }
        Err(err) => {
            let _ =
                rollback_from_emergency(&emergency_path, &active_db_path, &db_url, &state).await;
            return Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({
                    "error": format!("No se pudo completar la restauración y se revirtió al estado previo: {err}")
                })),
            ));
        }
    };

    // Re-sincronizar historial de backups en la BD restaurada evitando duplicados por ruta.
    for row in backup_history_snapshot {
        let exists: Option<i64> =
            sqlx::query_scalar("SELECT 1 FROM registros_backup WHERE ruta_archivo = ? LIMIT 1")
                .bind(&row.ruta_archivo)
                .fetch_optional(&new_pool)
                .await
                .ok()
                .flatten();
        if exists.is_none() {
            let _ = sqlx::query(
                "INSERT INTO registros_backup (ruta_archivo, tamano_bytes, sha256, version_esquema, tipo, estado, detalle_error, fecha_hora)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(&row.ruta_archivo)
            .bind(row.tamano_bytes)
            .bind(&row.sha256)
            .bind(&row.version_esquema)
            .bind(&row.tipo)
            .bind(&row.estado)
            .bind(&row.detalle_error)
            .bind(&row.fecha_hora)
            .execute(&new_pool)
            .await;
        }
    }

    state.swap_pool(new_pool);

    Ok(Json(ResultadoRestauracion {
        mensaje: format!(
            "Restauración completada desde {}. Se conservó una copia de emergencia previa.",
            file_name_of(&ruta)
        ),
        backup_emergencia_id: emergency.id,
        schema_version: verified_schema,
    }))
}

async fn copy_with_retry(src: &Path, dst: &Path) -> Result<(), String> {
    let mut last_err = String::new();
    for attempt in 0..10 {
        match fs::copy(src, dst) {
            Ok(_) => return Ok(()),
            Err(err) => {
                last_err = err.to_string();
                tokio::time::sleep(Duration::from_millis(60 * (attempt + 1))).await;
            }
        }
    }
    Err(format!(
        "No se pudo reemplazar el archivo de base de datos: {last_err}"
    ))
}

async fn rollback_from_emergency(
    emergency_path: &Path,
    active_db_path: &Path,
    db_url: &str,
    state: &AppState,
) -> Result<(), String> {
    remove_wal_sidecars(active_db_path).await?;
    copy_with_retry(emergency_path, active_db_path).await?;
    let restored_pool = init_pool(db_url).await.map_err(|err| err.to_string())?;
    state.swap_pool(restored_pool);
    Ok(())
}

pub async fn eliminar_backups_handler(
    State(state): State<AppState>,
    Json(payload): Json<EliminarBackupsPayload>,
) -> Result<Json<ResultadoEliminarBackups>, (StatusCode, Json<serde_json::Value>)> {
    let mut ids: Vec<i64> = payload.ids;
    ids.sort_unstable();
    ids.dedup();

    if ids.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "Seleccioná al menos un backup para eliminar." })),
        ));
    }

    let pool = state.pool();
    let total_ok: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM registros_backup WHERE estado = 'OK'")
            .fetch_one(&pool)
            .await
            .map_err(|err| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "error": err.to_string() })),
                )
            })?;

    let mut targets: Vec<(i64, String, String)> = Vec::new();
    for id in &ids {
        let row: Option<(i64, String, String)> =
            sqlx::query_as("SELECT id, ruta_archivo, estado FROM registros_backup WHERE id = ?")
                .bind(id)
                .fetch_optional(&pool)
                .await
                .map_err(|err| {
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        Json(serde_json::json!({ "error": err.to_string() })),
                    )
                })?;
        if let Some(found) = row {
            targets.push(found);
        }
    }

    let ok_to_delete = targets
        .iter()
        .filter(|(_, _, estado)| estado == "OK")
        .count() as i64;
    if total_ok > 0 && total_ok - ok_to_delete < 1 {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({
                "error": "Debe quedar al menos 1 backup válido guardado. Desmarcá uno para continuar."
            })),
        ));
    }

    let mut eliminados = 0_usize;
    for (id, ruta, _) in targets {
        let p = Path::new(&ruta);
        let _ = fs::remove_file(p);
        let _ = fs::remove_file(sidecar_sha256_path(p));
        let deleted = sqlx::query("DELETE FROM registros_backup WHERE id = ?")
            .bind(id)
            .execute(&pool)
            .await
            .map_err(|err| {
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(serde_json::json!({ "error": err.to_string() })),
                )
            })?;
        if deleted.rows_affected() > 0 {
            eliminados += 1;
        }
    }

    let mensaje = if eliminados == 1 {
        "Se eliminó 1 backup.".to_owned()
    } else {
        format!("Se eliminaron {eliminados} backups.")
    };

    Ok(Json(ResultadoEliminarBackups {
        eliminados,
        mensaje,
    }))
}
