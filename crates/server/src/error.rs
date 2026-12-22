use axum::Json;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use pedemonte_domain::DomainError;
use serde::Serialize;

#[derive(Debug, Serialize)]
struct ErrorBody {
    error: String,
}

#[derive(Debug)]
pub struct ApiError {
    status: StatusCode,
    message: String,
}

impl ApiError {
    pub fn new(status: StatusCode, message: impl Into<String>) -> Self {
        Self {
            status,
            message: message.into(),
        }
    }
}

impl From<DomainError> for ApiError {
    fn from(err: DomainError) -> Self {
        let status = match err {
            DomainError::DescuentoInvalido(_)
            | DomainError::CantidadInvalida
            | DomainError::DesbordamientoAritmetico
            | DomainError::MotivoRequerido
            | DomainError::DatoObligatorio(_)
            | DomainError::EstadoObraInvalido(_)
            | DomainError::PrecioInvalido(_)
            | DomainError::ArchivoExcelInvalido(_)
            | DomainError::MontoInvalido
            | DomainError::MedioPagoInvalido(_)
            | DomainError::AcopioSinItems
            | DomainError::PrecioManualRequerido(_)
            | DomainError::EntregaSinItems
            | DomainError::AjusteMontoCero
            | DomainError::CantidadExcedeDisponible { .. } => StatusCode::BAD_REQUEST,
            DomainError::ClienteNoEncontrado(_)
            | DomainError::ObraNoEncontrada(_)
            | DomainError::ProductoNoEncontrado(_)
            | DomainError::AcopioNoEncontrado(_)
            | DomainError::EntregaNoEncontrada(_)
            | DomainError::OperacionNoEncontrada(_, _) => StatusCode::NOT_FOUND,
            DomainError::DniCuitDuplicado(_)
            | DomainError::ClienteInactivo(_)
            | DomainError::AcopioNoVigente(_)
            | DomainError::OperacionNoModificable(_) => StatusCode::CONFLICT,
        };
        Self::new(status, err.to_string())
    }
}

impl From<sqlx::Error> for ApiError {
    fn from(err: sqlx::Error) -> Self {
        if let sqlx::Error::Database(ref db_err) = err
            && (db_err.is_unique_violation()
                || db_err
                    .message()
                    .contains("UNIQUE constraint failed: clientes.dni_cuit"))
        {
            return Self::new(
                StatusCode::CONFLICT,
                "Ya existe un cliente registrado con ese DNI o CUIT",
            );
        }

        tracing::error!("Error de base de datos: {err}");
        Self::new(
            StatusCode::INTERNAL_SERVER_ERROR,
            "Ocurrió un error interno al acceder a los datos",
        )
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (
            self.status,
            Json(ErrorBody {
                error: self.message,
            }),
        )
            .into_response()
    }
}
