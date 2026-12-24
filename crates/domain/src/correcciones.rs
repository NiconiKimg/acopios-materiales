use serde::{Deserialize, Serialize};

use crate::{Cents, DomainError, MilliQty};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AccionCorreccion {
    Edicion,
    Anulacion,
    Reversion,
    Ajuste,
    Devolucion,
    Cambio,
}

impl AccionCorreccion {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Edicion => "EDICION",
            Self::Anulacion => "ANULACION",
            Self::Reversion => "REVERSION",
            Self::Ajuste => "AJUSTE",
            Self::Devolucion => "DEVOLUCION",
            Self::Cambio => "CAMBIO",
        }
    }
}

impl std::str::FromStr for AccionCorreccion {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_uppercase().as_str() {
            "EDICION" => Ok(Self::Edicion),
            "ANULACION" => Ok(Self::Anulacion),
            "REVERSION" => Ok(Self::Reversion),
            "AJUSTE" => Ok(Self::Ajuste),
            "DEVOLUCION" => Ok(Self::Devolucion),
            "CAMBIO" => Ok(Self::Cambio),
            _ => Err(DomainError::DatoObligatorio("accion")),
        }
    }
}

impl TryFrom<&str> for AccionCorreccion {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        value.parse()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum CuentaAjuste {
    Acopios,
    EntregasDirectas,
}

impl CuentaAjuste {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Acopios => "ACOPIOS",
            Self::EntregasDirectas => "ENTREGAS_DIRECTAS",
        }
    }
}

impl std::str::FromStr for CuentaAjuste {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_uppercase().as_str() {
            "ACOPIOS" => Ok(Self::Acopios),
            "ENTREGAS_DIRECTAS" => Ok(Self::EntregasDirectas),
            _ => Err(DomainError::DatoObligatorio("cuenta")),
        }
    }
}

impl TryFrom<&str> for CuentaAjuste {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        value.parse()
    }
}

/// Valoriza una devolución o cambio al precio unitario congelado del acopio original.
pub fn calcular_valor_devolucion_acopio(
    cantidad_m: MilliQty,
    precio_acopio_con_iva_cts: Cents,
) -> Result<Cents, DomainError> {
    if precio_acopio_con_iva_cts.get() < 0 {
        return Err(DomainError::PrecioInvalido("precio_acopio_con_iva_cts"));
    }
    Cents::from_qty_and_unit_price(cantidad_m, precio_acopio_con_iva_cts)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::validar_motivo;

    #[test]
    fn accion_correccion_convierte_todos_los_valores() {
        for (raw, expected) in [
            ("edicion", AccionCorreccion::Edicion),
            ("ANULACION", AccionCorreccion::Anulacion),
            ("Reversion", AccionCorreccion::Reversion),
            ("ajuste", AccionCorreccion::Ajuste),
            ("DEVOLUCION", AccionCorreccion::Devolucion),
            ("cambio", AccionCorreccion::Cambio),
        ] {
            let parsed = AccionCorreccion::try_from(raw).expect("acción válida");
            assert_eq!(parsed, expected);
            assert_eq!(AccionCorreccion::try_from(parsed.as_str()), Ok(expected));
        }
        assert!(AccionCorreccion::try_from("ELIMINACION").is_err());
    }

    #[test]
    fn cuenta_ajuste_convierte_valores_validos() {
        assert_eq!(CuentaAjuste::try_from("acopios"), Ok(CuentaAjuste::Acopios));
        assert_eq!(
            CuentaAjuste::try_from("ENTREGAS_DIRECTAS"),
            Ok(CuentaAjuste::EntregasDirectas)
        );
        assert!(CuentaAjuste::try_from("CAJA").is_err());
    }

    #[test]
    fn valor_devolucion_acopio_usa_precio_congelado_y_detecta_overflow() {
        let exacto = calcular_valor_devolucion_acopio(
            MilliQty::new(2_500).expect("2.5 unidades"),
            Cents::new(1_000_000),
        )
        .expect("cálculo válido");
        assert_eq!(exacto, Cents::new(2_500_000));

        assert_eq!(
            calcular_valor_devolucion_acopio(
                MilliQty::from_units(1).expect("1 unidad"),
                Cents::new(-1),
            ),
            Err(DomainError::PrecioInvalido("precio_acopio_con_iva_cts"))
        );

        assert_eq!(
            calcular_valor_devolucion_acopio(
                MilliQty::new(i64::MAX).expect("max"),
                Cents::new(i64::MAX),
            ),
            Err(DomainError::DesbordamientoAritmetico)
        );

        assert_eq!(validar_motivo("   "), Err(DomainError::MotivoRequerido));
        assert_eq!(validar_motivo("Error de carga"), Ok("Error de carga"));
    }
}
