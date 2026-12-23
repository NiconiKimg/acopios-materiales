use std::str::FromStr;
use std::time::Duration;

use sqlx::SqlitePool;
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePoolOptions, SqliteSynchronous};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum DbError {
    #[error("Error de base de datos: {0}")]
    Sqlx(#[from] sqlx::Error),

    #[error("Error al aplicar migraciones: {0}")]
    Migrate(#[from] sqlx::migrate::MigrateError),
}

/// Abre el pool SQLite en modo WAL con claves foráneas activas y aplica las migraciones embebidas.
pub async fn init_pool(database_url: &str) -> Result<SqlitePool, DbError> {
    let options = SqliteConnectOptions::from_str(database_url)?
        .create_if_missing(true)
        .journal_mode(SqliteJournalMode::Wal)
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(5))
        .synchronous(SqliteSynchronous::Normal);

    let pool = SqlitePoolOptions::new()
        .max_connections(8)
        .connect_with(options)
        .await?;

    sqlx::migrate!("./migrations").run(&pool).await?;
    sqlx::query("PRAGMA optimize;").execute(&pool).await?;
    Ok(pool)
}

pub async fn current_schema_version(pool: &SqlitePool) -> Result<String, sqlx::Error> {
    let version: Option<i64> =
        sqlx::query_scalar("SELECT MAX(version) FROM _sqlx_migrations WHERE success = 1")
            .fetch_one(pool)
            .await?;

    Ok(match version {
        Some(v) => format!("{v:04}"),
        None => crate::SCHEMA_VERSION.to_owned(),
    })
}
