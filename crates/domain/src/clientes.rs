use serde::{Deserialize, Serialize};

use crate::{DomainError, validar_campo_obligatorio};

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct ClienteInput {
    pub nombre_razon_social: String,
    pub apellido: Option<String>,
    #[serde(default)]
    pub es_persona_juridica: bool,
    pub dni_cuit: String,
    pub telefono: String,
    pub apodo: Option<String>,
    pub observaciones: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ClienteValidado {
    pub nombre_razon_social: String,
    pub apellido: Option<String>,
    pub dni_cuit: String,
    pub telefono: String,
    pub apodo: Option<String>,
    pub observaciones: Option<String>,
}

impl ClienteInput {
    /// Valida campos obligatorios según tipo de persona y normaliza opcionales vacíos a `None`.
    pub fn validar(&self) -> Result<ClienteValidado, DomainError> {
        let nombre_razon_social =
            validar_campo_obligatorio("nombre_razon_social", &self.nombre_razon_social)?.to_owned();
        let dni_cuit = validar_campo_obligatorio("dni_cuit", &self.dni_cuit)?.to_owned();
        let telefono = validar_campo_obligatorio("telefono", &self.telefono)?.to_owned();

        let apellido = if self.es_persona_juridica {
            normalizar_opcional(self.apellido.as_deref())
        } else {
            let raw = self.apellido.as_deref().unwrap_or("");
            Some(validar_campo_obligatorio("apellido", raw)?.to_owned())
        };

        Ok(ClienteValidado {
            nombre_razon_social,
            apellido,
            dni_cuit,
            telefono,
            apodo: normalizar_opcional(self.apodo.as_deref()),
            observaciones: normalizar_opcional(self.observaciones.as_deref()),
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EstadoObra {
    Activa,
    Finalizada,
    Inactiva,
}

impl EstadoObra {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Activa => "ACTIVA",
            Self::Finalizada => "FINALIZADA",
            Self::Inactiva => "INACTIVA",
        }
    }
}

impl TryFrom<&str> for EstadoObra {
    type Error = DomainError;

    fn try_from(value: &str) -> Result<Self, Self::Error> {
        match value.trim().to_ascii_uppercase().as_str() {
            "ACTIVA" => Ok(Self::Activa),
            "FINALIZADA" => Ok(Self::Finalizada),
            "INACTIVA" => Ok(Self::Inactiva),
            _ => Err(DomainError::EstadoObraInvalido(value.to_owned())),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct ObraInput {
    pub nombre: String,
    pub direccion: String,
    pub observaciones: Option<String>,
    pub estado: Option<EstadoObra>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ObraValidada {
    pub nombre: String,
    pub direccion: String,
    pub observaciones: Option<String>,
    pub estado: EstadoObra,
}

impl ObraInput {
    pub fn validar(&self) -> Result<ObraValidada, DomainError> {
        let nombre = validar_campo_obligatorio("nombre", &self.nombre)?.to_owned();
        let direccion = validar_campo_obligatorio("direccion", &self.direccion)?.to_owned();

        Ok(ObraValidada {
            nombre,
            direccion,
            observaciones: normalizar_opcional(self.observaciones.as_deref()),
            estado: self.estado.unwrap_or(EstadoObra::Activa),
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AccionBajaCliente {
    EliminacionFisica,
    BajaLogica,
}

fn normalizar_opcional(valor: Option<&str>) -> Option<String> {
    valor
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn persona_fisica_base() -> ClienteInput {
        ClienteInput {
            nombre_razon_social: "  Juan  ".to_owned(),
            apellido: Some("  Pérez ".to_owned()),
            es_persona_juridica: false,
            dni_cuit: " 30123456 ".to_owned(),
            telefono: " 3415550000 ".to_owned(),
            apodo: Some("   ".to_owned()),
            observaciones: None,
        }
    }

    #[test]
    fn persona_fisica_valida_y_normaliza_opcionales() {
        let validado = persona_fisica_base().validar();
        assert_eq!(
            validado,
            Ok(ClienteValidado {
                nombre_razon_social: "Juan".to_owned(),
                apellido: Some("Pérez".to_owned()),
                dni_cuit: "30123456".to_owned(),
                telefono: "3415550000".to_owned(),
                apodo: None,
                observaciones: None,
            })
        );
    }

    #[test]
    fn persona_fisica_exige_apellido() {
        let mut input = persona_fisica_base();
        input.apellido = None;
        assert_eq!(
            input.validar(),
            Err(DomainError::DatoObligatorio("apellido"))
        );

        input.apellido = Some("   ".to_owned());
        assert_eq!(
            input.validar(),
            Err(DomainError::DatoObligatorio("apellido"))
        );
    }

    #[test]
    fn razon_social_admite_apellido_vacio_o_nulo() {
        let input = ClienteInput {
            nombre_razon_social: "Constructora del Sur SA".to_owned(),
            apellido: Some("  ".to_owned()),
            es_persona_juridica: true,
            dni_cuit: "30-71111111-9".to_owned(),
            telefono: "3414440000".to_owned(),
            apodo: Some("Sur SA".to_owned()),
            observaciones: Some("Cuenta corriente".to_owned()),
        };

        assert_eq!(
            input.validar(),
            Ok(ClienteValidado {
                nombre_razon_social: "Constructora del Sur SA".to_owned(),
                apellido: None,
                dni_cuit: "30-71111111-9".to_owned(),
                telefono: "3414440000".to_owned(),
                apodo: Some("Sur SA".to_owned()),
                observaciones: Some("Cuenta corriente".to_owned()),
            })
        );
    }

    #[test]
    fn cliente_rechaza_campos_obligatorios_vacios() {
        let mut sin_nombre = persona_fisica_base();
        sin_nombre.nombre_razon_social = "  ".to_owned();
        assert_eq!(
            sin_nombre.validar(),
            Err(DomainError::DatoObligatorio("nombre_razon_social"))
        );

        let mut sin_dni = persona_fisica_base();
        sin_dni.dni_cuit = String::new();
        assert_eq!(
            sin_dni.validar(),
            Err(DomainError::DatoObligatorio("dni_cuit"))
        );

        let mut sin_tel = persona_fisica_base();
        sin_tel.telefono = "\t ".to_owned();
        assert_eq!(
            sin_tel.validar(),
            Err(DomainError::DatoObligatorio("telefono"))
        );
    }

    #[test]
    fn obra_valida_obligatorios_y_estado_por_defecto() {
        let input = ObraInput {
            nombre: "  Casa Norte ".to_owned(),
            direccion: " San Martín 123 ".to_owned(),
            observaciones: Some("  ".to_owned()),
            estado: None,
        };
        assert_eq!(
            input.validar(),
            Ok(ObraValidada {
                nombre: "Casa Norte".to_owned(),
                direccion: "San Martín 123".to_owned(),
                observaciones: None,
                estado: EstadoObra::Activa,
            })
        );

        let sin_dir = ObraInput {
            nombre: "Galpón".to_owned(),
            direccion: "   ".to_owned(),
            observaciones: None,
            estado: Some(EstadoObra::Activa),
        };
        assert_eq!(
            sin_dir.validar(),
            Err(DomainError::DatoObligatorio("direccion"))
        );
    }

    #[test]
    fn estado_obra_convierte_valores_validos_y_rechaza_invalidos() {
        assert_eq!(EstadoObra::try_from("ACTIVA"), Ok(EstadoObra::Activa));
        assert_eq!(
            EstadoObra::try_from("finalizada"),
            Ok(EstadoObra::Finalizada)
        );
        assert_eq!(EstadoObra::try_from("Inactiva"), Ok(EstadoObra::Inactiva));
        assert_eq!(
            EstadoObra::try_from("SUSPENDIDA"),
            Err(DomainError::EstadoObraInvalido("SUSPENDIDA".to_owned()))
        );
    }
}
