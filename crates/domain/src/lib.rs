#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

mod clientes;
mod correcciones;
mod economia;
mod entregas;
mod error;
mod excel_import;
mod productos;
mod types;

pub use clientes::{
    AccionBajaCliente, ClienteInput, ClienteValidado, EstadoObra, ObraInput, ObraValidada,
};
pub use correcciones::{AccionCorreccion, CuentaAjuste, calcular_valor_devolucion_acopio};
pub use economia::{
    CalculoItemAcopio, EstadoAcopio, EstadoPago, ImputacionFifo, MedioPago, ResultadoFifo,
    ResumenSaldosObra, TramoAporteFifo, calcular_item_acopio, calcular_saldos_obra,
    consumir_aportes_fifo,
};
pub use entregas::{DesgloseRetiroAcopio, OrigenEntregaDirecta, calcular_desglose_retiro_acopio};
pub use error::DomainError;
pub use excel_import::{
    FilaExcelParseada, PlanillaExcelLeida, parse_lista_precios_xlsx, parse_price_cents,
};
pub use productos::{OrigenPrecio, ProductoInput, ProductoValidado, es_precio_comodin};
pub use types::{Bps, Cents, MilliQty, validar_campo_obligatorio, validar_motivo};
