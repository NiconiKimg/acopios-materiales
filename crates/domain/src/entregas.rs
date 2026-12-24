use serde::{Deserialize, Serialize};

use crate::{DomainError, MilliQty};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OrigenEntregaDirecta {
    SinAcopio,
    Excedente,
}

impl OrigenEntregaDirecta {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::SinAcopio => "SIN_ACOPIO",
            Self::Excedente => "EXCEDENTE",
        }
    }
}

impl std::str::FromStr for OrigenEntregaDirecta {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_uppercase().as_str() {
            "SIN_ACOPIO" => Ok(Self::SinAcopio),
            "EXCEDENTE" => Ok(Self::Excedente),
            _ => Err(DomainError::DatoObligatorio("origen")),
        }
    }
}

impl TryFrom<&str> for OrigenEntregaDirecta {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        value.parse()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DesgloseRetiroAcopio {
    pub cantidad_desde_acopio_m: i64,
    pub cantidad_excedente_m: i64,
    pub acopio_completado: bool,
}

/// Separa un retiro solicitado entre la cantidad disponible del acopio y el excedente.
pub fn calcular_desglose_retiro_acopio(
    cantidad_solicitada: MilliQty,
    disponible_m: i64,
) -> Result<DesgloseRetiroAcopio, DomainError> {
    if disponible_m < 0 {
        return Err(DomainError::CantidadInvalida);
    }

    let solicitada = cantidad_solicitada.get();
    let desde_acopio = solicitada.min(disponible_m);
    let excedente = solicitada
        .checked_sub(desde_acopio)
        .ok_or(DomainError::DesbordamientoAritmetico)?;
    let acopio_completado = disponible_m > 0 && desde_acopio == disponible_m;

    Ok(DesgloseRetiroAcopio {
        cantidad_desde_acopio_m: desde_acopio,
        cantidad_excedente_m: excedente,
        acopio_completado,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desglose_retiro_valores_limite() {
        let disponible = 10_000;

        // disponible - 1 milésima
        let menos_uno =
            calcular_desglose_retiro_acopio(MilliQty::new(9_999).expect("9.999"), disponible)
                .expect("válido");
        assert_eq!(menos_uno.cantidad_desde_acopio_m, 9_999);
        assert_eq!(menos_uno.cantidad_excedente_m, 0);
        assert!(!menos_uno.acopio_completado);

        // == disponible
        let exacto =
            calcular_desglose_retiro_acopio(MilliQty::new(10_000).expect("10.000"), disponible)
                .expect("válido");
        assert_eq!(exacto.cantidad_desde_acopio_m, 10_000);
        assert_eq!(exacto.cantidad_excedente_m, 0);
        assert!(exacto.acopio_completado);

        // disponible + 1 milésima
        let mas_uno =
            calcular_desglose_retiro_acopio(MilliQty::new(10_001).expect("10.001"), disponible)
                .expect("válido");
        assert_eq!(mas_uno.cantidad_desde_acopio_m, 10_000);
        assert_eq!(mas_uno.cantidad_excedente_m, 1);
        assert!(mas_uno.acopio_completado);

        // disponible == 0
        let cero = calcular_desglose_retiro_acopio(MilliQty::new(2_500).expect("2.500"), 0)
            .expect("válido");
        assert_eq!(cero.cantidad_desde_acopio_m, 0);
        assert_eq!(cero.cantidad_excedente_m, 2_500);
        assert!(!cero.acopio_completado);

        // disponible negativo debe fallar
        assert_eq!(
            calcular_desglose_retiro_acopio(MilliQty::new(1_000).expect("1.000"), -1),
            Err(DomainError::CantidadInvalida)
        );
    }

    #[test]
    fn origen_entrega_directa_convierte_valores() {
        assert_eq!(
            OrigenEntregaDirecta::try_from("sin_acopio"),
            Ok(OrigenEntregaDirecta::SinAcopio)
        );
        assert_eq!(
            OrigenEntregaDirecta::try_from("EXCEDENTE"),
            Ok(OrigenEntregaDirecta::Excedente)
        );
        assert_eq!(OrigenEntregaDirecta::SinAcopio.as_str(), "SIN_ACOPIO");
        assert_eq!(OrigenEntregaDirecta::Excedente.as_str(), "EXCEDENTE");
        assert!(OrigenEntregaDirecta::try_from("OTRO").is_err());
    }
}
