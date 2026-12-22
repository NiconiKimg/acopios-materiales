#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

mod clientes;
mod error;
mod types;

pub use clientes::{
    AccionBajaCliente, ClienteInput, ClienteValidado, EstadoObra, ObraInput, ObraValidada,
};
pub use error::DomainError;
pub use types::{Bps, Cents, MilliQty, validar_campo_obligatorio, validar_motivo};
