use serde::{Deserialize, Serialize};

use crate::{DomainError, validar_campo_obligatorio};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OrigenPrecio {
    Alta,
    Edicion,
    Importacion,
    Acopio,
}

impl OrigenPrecio {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Alta => "ALTA",
            Self::Edicion => "EDICION",
            Self::Importacion => "IMPORTACION",
            Self::Acopio => "ACOPIO",
        }
    }
}

impl std::str::FromStr for OrigenPrecio {
    type Err = DomainError;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        match value.trim().to_ascii_uppercase().as_str() {
            "ALTA" => Ok(Self::Alta),
            "EDICION" => Ok(Self::Edicion),
            "IMPORTACION" => Ok(Self::Importacion),
            "ACOPIO" => Ok(Self::Acopio),
            _ => Err(DomainError::EstadoObraInvalido(value.to_owned())),
        }
    }
}

impl TryFrom<&str> for OrigenPrecio {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        value.parse()
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct ProductoInput {
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
    pub activo: Option<bool>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ProductoValidado {
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
    pub activo: bool,
}

impl ProductoInput {
    pub fn validar(&self) -> Result<ProductoValidado, DomainError> {
        let codigo = validar_campo_obligatorio("codigo", &self.codigo)?.to_owned();
        let descripcion = validar_campo_obligatorio("descripcion", &self.descripcion)?.to_owned();

        if self.precio_sin_iva_cts < 0 {
            return Err(DomainError::PrecioInvalido("precio_sin_iva_cts"));
        }
        if self.precio_con_iva_cts < 0 {
            return Err(DomainError::PrecioInvalido("precio_con_iva_cts"));
        }

        let categoria = self
            .categoria
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned);

        Ok(ProductoValidado {
            codigo,
            descripcion,
            categoria,
            precio_sin_iva_cts: self.precio_sin_iva_cts,
            precio_con_iva_cts: self.precio_con_iva_cts,
            activo: self.activo.unwrap_or(true),
        })
    }
}

/// Los ítems cargados a `$0,01` en la lista de precios se tratan como conceptos comodín.
#[must_use]
pub const fn es_precio_comodin(precio_sin_iva_cts: i64, precio_con_iva_cts: i64) -> bool {
    precio_sin_iva_cts == 1 || precio_con_iva_cts == 1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn producto_valida_obligatorios_y_limites_de_precio() {
        let valido = ProductoInput {
            codigo: " 80012 ".to_owned(),
            descripcion: " CEMENTO MEDIA BOLSA ".to_owned(),
            categoria: Some("   ".to_owned()),
            precio_sin_iva_cts: 0,
            precio_con_iva_cts: 1,
            activo: None,
        }
        .validar();

        assert_eq!(
            valido,
            Ok(ProductoValidado {
                codigo: "80012".to_owned(),
                descripcion: "CEMENTO MEDIA BOLSA".to_owned(),
                categoria: None,
                precio_sin_iva_cts: 0,
                precio_con_iva_cts: 1,
                activo: true,
            })
        );

        let neg_sin_iva = ProductoInput {
            codigo: "100".to_owned(),
            descripcion: "ARENA".to_owned(),
            categoria: None,
            precio_sin_iva_cts: -1,
            precio_con_iva_cts: 100,
            activo: Some(true),
        }
        .validar();
        assert_eq!(
            neg_sin_iva,
            Err(DomainError::PrecioInvalido("precio_sin_iva_cts"))
        );

        let neg_con_iva = ProductoInput {
            codigo: "100".to_owned(),
            descripcion: "ARENA".to_owned(),
            categoria: None,
            precio_sin_iva_cts: 100,
            precio_con_iva_cts: -1,
            activo: Some(true),
        }
        .validar();
        assert_eq!(
            neg_con_iva,
            Err(DomainError::PrecioInvalido("precio_con_iva_cts"))
        );
    }

    #[test]
    fn detecta_items_comodin() {
        assert!(es_precio_comodin(1, 1));
        assert!(es_precio_comodin(0, 1));
        assert!(es_precio_comodin(1, 121));
        assert!(!es_precio_comodin(0, 0));
        assert!(!es_precio_comodin(100, 121));
    }
}
