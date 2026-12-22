use serde::{Deserialize, Serialize};

use crate::DomainError;

const BPS_SCALE: i128 = 10_000;
const MILLI_SCALE: i128 = 1_000;

/// Importe monetario en centavos (`100` = `$1,00`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Cents(pub i64);

impl Cents {
    pub const ZERO: Self = Self(0);

    #[must_use]
    pub const fn new(value: i64) -> Self {
        Self(value)
    }

    #[must_use]
    pub const fn get(self) -> i64 {
        self.0
    }

    pub fn checked_add(self, rhs: Self) -> Result<Self, DomainError> {
        self.0
            .checked_add(rhs.0)
            .map(Self)
            .ok_or(DomainError::DesbordamientoAritmetico)
    }

    pub fn checked_sub(self, rhs: Self) -> Result<Self, DomainError> {
        self.0
            .checked_sub(rhs.0)
            .map(Self)
            .ok_or(DomainError::DesbordamientoAritmetico)
    }

    /// Calcula `self * (10000 - discount) / 10000` redondeando al centavo con half-up.
    pub fn apply_discount(self, discount: Bps) -> Result<Self, DomainError> {
        let factor = BPS_SCALE - i128::from(discount.get());
        let numerator = i128::from(self.0) * factor;
        let rounded = div_round_half_up(numerator, BPS_SCALE);
        i64::try_from(rounded)
            .map(Self)
            .map_err(|_| DomainError::DesbordamientoAritmetico)
    }

    /// Multiplica cantidad en milésimas por precio unitario con redondeo half-up al centavo.
    pub fn from_qty_and_unit_price(qty: MilliQty, unit_price: Self) -> Result<Self, DomainError> {
        let numerator = i128::from(qty.get()) * i128::from(unit_price.0);
        let rounded = div_round_half_up(numerator, MILLI_SCALE);
        i64::try_from(rounded)
            .map(Self)
            .map_err(|_| DomainError::DesbordamientoAritmetico)
    }
}

/// Cantidad de material en milésimas de unidad (`1000` = `1,000`). Siempre positiva.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct MilliQty(i64);

impl MilliQty {
    pub fn new(value: i64) -> Result<Self, DomainError> {
        if value <= 0 {
            return Err(DomainError::CantidadInvalida);
        }
        Ok(Self(value))
    }

    pub fn from_units(units: i64) -> Result<Self, DomainError> {
        let scaled = units
            .checked_mul(1_000)
            .ok_or(DomainError::DesbordamientoAritmetico)?;
        Self::new(scaled)
    }

    #[must_use]
    pub const fn get(self) -> i64 {
        self.0
    }

    pub fn checked_add(self, rhs: Self) -> Result<Self, DomainError> {
        self.0
            .checked_add(rhs.0)
            .map(Self)
            .ok_or(DomainError::DesbordamientoAritmetico)
    }

    pub fn checked_sub(self, rhs: Self) -> Result<Self, DomainError> {
        let diff = self
            .0
            .checked_sub(rhs.0)
            .ok_or(DomainError::DesbordamientoAritmetico)?;
        Self::new(diff)
    }
}

/// Porcentaje en puntos básicos (`0` = `0,00%`, `10000` = `100,00%`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct Bps(u16);

impl Bps {
    pub const ZERO: Self = Self(0);
    pub const MAX: Self = Self(10_000);

    pub fn new(value: u16) -> Result<Self, DomainError> {
        if value > 10_000 {
            return Err(DomainError::DescuentoInvalido(value));
        }
        Ok(Self(value))
    }

    #[must_use]
    pub const fn get(self) -> u16 {
        self.0
    }
}

pub fn validar_motivo(motivo: &str) -> Result<&str, DomainError> {
    let trimmed = motivo.trim();
    if trimmed.is_empty() {
        return Err(DomainError::MotivoRequerido);
    }
    Ok(trimmed)
}

pub fn validar_campo_obligatorio<'a>(
    campo: &'static str,
    valor: &'a str,
) -> Result<&'a str, DomainError> {
    let trimmed = valor.trim();
    if trimmed.is_empty() {
        return Err(DomainError::DatoObligatorio(campo));
    }
    Ok(trimmed)
}

fn div_round_half_up(numerator: i128, denominator: i128) -> i128 {
    let half = denominator / 2;
    if numerator >= 0 {
        (numerator + half) / denominator
    } else {
        (numerator - half) / denominator
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bps_respeta_limites_y_particiones() {
        assert_eq!(Bps::new(0).map(Bps::get), Ok(0));
        assert_eq!(Bps::new(1).map(Bps::get), Ok(1));
        assert_eq!(Bps::new(10_000).map(Bps::get), Ok(10_000));
        assert_eq!(
            Bps::new(10_001),
            Err(DomainError::DescuentoInvalido(10_001))
        );
        assert_eq!(
            Bps::new(u16::MAX),
            Err(DomainError::DescuentoInvalido(u16::MAX))
        );
    }

    #[test]
    fn milli_qty_rechaza_cero_y_negativos() {
        assert_eq!(MilliQty::new(0), Err(DomainError::CantidadInvalida));
        assert_eq!(MilliQty::new(-1), Err(DomainError::CantidadInvalida));
        assert_eq!(MilliQty::new(1).map(MilliQty::get), Ok(1));
        assert_eq!(MilliQty::from_units(6).map(MilliQty::get), Ok(6_000));
        assert_eq!(
            MilliQty::from_units(i64::MAX),
            Err(DomainError::DesbordamientoAritmetico)
        );
    }

    #[test]
    fn milli_qty_checked_sub_impide_cero_y_negativos() {
        let cinco = MilliQty::from_units(5).unwrap_or(MilliQty(5_000));
        let tres = MilliQty::from_units(3).unwrap_or(MilliQty(3_000));
        assert_eq!(cinco.checked_sub(tres).map(MilliQty::get), Ok(2_000));
        assert_eq!(cinco.checked_sub(cinco), Err(DomainError::CantidadInvalida));
        assert_eq!(tres.checked_sub(cinco), Err(DomainError::CantidadInvalida));
    }

    #[test]
    fn cents_aritmetica_detecta_overflow() {
        assert_eq!(
            Cents::new(i64::MAX).checked_add(Cents::new(1)),
            Err(DomainError::DesbordamientoAritmetico)
        );
        assert_eq!(
            Cents::new(i64::MIN).checked_sub(Cents::new(1)),
            Err(DomainError::DesbordamientoAritmetico)
        );
        assert_eq!(
            Cents::new(150_000).checked_sub(Cents::new(42_000)),
            Ok(Cents::new(108_000))
        );
    }

    #[test]
    fn descuento_aplica_redondeo_half_up_exacto() {
        let descuento_12_5 = Bps::new(1_250).unwrap_or(Bps::ZERO);
        assert_eq!(
            Cents::new(100).apply_discount(descuento_12_5),
            Ok(Cents::new(88))
        );
        assert_eq!(
            Cents::new(700_000).apply_discount(Bps::ZERO),
            Ok(Cents::new(700_000))
        );
        assert_eq!(
            Cents::new(700_000).apply_discount(Bps::MAX),
            Ok(Cents::ZERO)
        );
        assert_eq!(
            Cents::new(-100).apply_discount(descuento_12_5),
            Ok(Cents::new(-88))
        );
    }

    #[test]
    fn subtotal_por_cantidad_y_precio_unitario() {
        let seis_bolsas = MilliQty::from_units(6).unwrap_or(MilliQty(6_000));
        assert_eq!(
            Cents::from_qty_and_unit_price(seis_bolsas, Cents::new(700_000)),
            Ok(Cents::new(4_200_000))
        );

        let media_unidad = MilliQty::new(500).unwrap_or(MilliQty(500));
        assert_eq!(
            Cents::from_qty_and_unit_price(media_unidad, Cents::new(101)),
            Ok(Cents::new(51))
        );

        let una_unidad = MilliQty::new(1_000).unwrap_or(MilliQty(1_000));
        assert_eq!(
            Cents::from_qty_and_unit_price(una_unidad, Cents::new(i64::MAX)),
            Ok(Cents::new(i64::MAX))
        );
        assert_eq!(
            Cents::from_qty_and_unit_price(seis_bolsas, Cents::new(i64::MAX)),
            Err(DomainError::DesbordamientoAritmetico)
        );
    }

    #[test]
    fn validaciones_de_texto_obligatorio() {
        assert_eq!(validar_motivo(""), Err(DomainError::MotivoRequerido));
        assert_eq!(
            validar_motivo("   \t\n "),
            Err(DomainError::MotivoRequerido)
        );
        assert_eq!(validar_motivo("  error de carga "), Ok("error de carga"));

        assert_eq!(
            validar_campo_obligatorio("dni_cuit", "   "),
            Err(DomainError::DatoObligatorio("dni_cuit"))
        );
        assert_eq!(
            validar_campo_obligatorio("dni_cuit", " 30-71655456-9 "),
            Ok("30-71655456-9")
        );
    }
}
