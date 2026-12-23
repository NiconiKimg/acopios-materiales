#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

pub mod backups;
pub mod clientes;
pub mod configuracion;
pub mod correcciones;
pub mod db;
pub mod documentos;
pub mod economia;
pub mod entregas;
pub mod error;
pub mod http;
pub mod lan_discovery;
pub mod obras;
pub mod pdf_engine;
pub mod productos;
pub mod search;
pub mod updates;

pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
pub const MIN_CLIENT_VERSION: &str = "0.1.0";
pub const SCHEMA_VERSION: &str = "0003_indices_rendimiento";
