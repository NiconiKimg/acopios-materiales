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
}
