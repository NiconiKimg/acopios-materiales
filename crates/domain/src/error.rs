use thiserror::Error;

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum DomainError {
    #[error("El descuento ({0} bps) debe estar entre 0 y 10000 puntos básicos")]
    DescuentoInvalido(u16),

    #[error("La cantidad debe ser mayor a cero")]
    CantidadInvalida,

    #[error("El cálculo excedió el rango numérico permitido")]
    DesbordamientoAritmetico,

    #[error("El motivo es obligatorio para esta operación")]
    MotivoRequerido,

    #[error("El campo '{0}' es obligatorio")]
    DatoObligatorio(&'static str),

    #[error("Ya existe un cliente registrado con el DNI o CUIT '{0}'")]
    DniCuitDuplicado(String),

    #[error("No se encontró el cliente con identificador {0}")]
    ClienteNoEncontrado(i64),

    #[error("El cliente {0} está inactivo y no admite nuevas obras")]
    ClienteInactivo(i64),

    #[error("No se encontró la obra con identificador {0}")]
    ObraNoEncontrada(i64),

    #[error("El estado de obra '{0}' no es válido")]
    EstadoObraInvalido(String),

    #[error("No se encontró el producto con identificador {0}")]
    ProductoNoEncontrado(i64),

    #[error("El precio '{0}' no puede ser negativo")]
    PrecioInvalido(&'static str),

    #[error("No se pudo leer la planilla Excel: {0}")]
    ArchivoExcelInvalido(String),

    #[error("El monto debe ser mayor a cero")]
    MontoInvalido,

    #[error("El medio de pago '{0}' no es válido")]
    MedioPagoInvalido(String),

    #[error("El acopio debe incluir al menos un producto")]
    AcopioSinItems,

    #[error("El producto '{0}' requiere ingresar un precio manual")]
    PrecioManualRequerido(String),

    #[error("La entrega debe incluir al menos un ítem")]
    EntregaSinItems,

    #[error("No se encontró el acopio con identificador {0}")]
    AcopioNoEncontrado(i64),

    #[error("El acopio {0} no está vigente para nuevos retiros")]
    AcopioNoVigente(i64),

    #[error("No se encontró la entrega con identificador {0}")]
    EntregaNoEncontrada(i64),

    #[error("No se encontró la operación '{0}' con identificador {1}")]
    OperacionNoEncontrada(&'static str, i64),

    #[error("{0}")]
    OperacionNoModificable(String),

    #[error("El monto del ajuste debe ser distinto de cero")]
    AjusteMontoCero,

    #[error("La cantidad solicitada ({solicitada_m}) excede el disponible ({disponible_m})")]
    CantidadExcedeDisponible {
        solicitada_m: i64,
        disponible_m: i64,
    },
}
