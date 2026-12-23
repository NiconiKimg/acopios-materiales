use axum::extract::{DefaultBodyLimit, State};
use axum::http::StatusCode;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use tower_http::cors::CorsLayer;
use tower_http::trace::TraceLayer;

use crate::clientes;
use crate::configuracion;
use crate::correcciones;
use crate::db::current_schema_version;
use crate::documentos;
use crate::economia;
use crate::entregas;
use crate::obras;
use crate::productos;
use crate::{APP_VERSION, MIN_CLIENT_VERSION, SCHEMA_VERSION};

const MAX_EXCEL_BYTES: usize = 15 * 1024 * 1024;

#[derive(Clone)]
pub struct AppState {
    pool: SqlitePool,
}

impl AppState {
    #[must_use]
    pub const fn new(pool: SqlitePool) -> Self {
        Self { pool }
    }

    #[must_use]
    pub fn pool(&self) -> &SqlitePool {
        &self.pool
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ServerStatus {
    pub status: String,
    pub app_version: String,
    pub min_client_version: String,
    pub schema_version: String,
}

pub fn build_router(state: AppState) -> Router {
    let import_preview = Router::new()
        .route(
            "/productos/importar/preview",
            post(productos::previsualizar_importacion_excel),
        )
        .layer(DefaultBodyLimit::max(MAX_EXCEL_BYTES));

    Router::new()
        .route("/health", get(health_handler))
        .route("/version", get(version_handler))
        .route(
            "/clientes",
            get(clientes::listar_clientes).post(clientes::crear_cliente),
        )
        .route(
            "/clientes/{id}",
            get(clientes::obtener_cliente).put(clientes::actualizar_cliente),
        )
        .route("/clientes/{id}/baja", post(clientes::dar_de_baja_cliente))
        .route(
            "/clientes/{id}/reactivar",
            post(clientes::reactivar_cliente),
        )
        .route(
            "/clientes/{id}/obras",
            get(obras::listar_obras_de_cliente).post(obras::crear_obra),
        )
        .route("/obras", get(obras::listar_obras_selector))
        .route("/obras/{id}", put(obras::actualizar_obra))
        .route("/inicio/alertas", get(economia::obtener_alertas_inicio))
        .route("/obras/{id}/resumen", get(economia::obtener_resumen_obra))
        .route("/obras/{id}/resumen/pdf", get(documentos::pdf_resumen_obra))
        .route(
            "/clientes/{id}/exportar-excel",
            get(documentos::exportar_excel_cliente),
        )
        .route("/obras/{id}/pagos", post(economia::registrar_pago))
        .route("/obras/{id}/acopios", post(economia::registrar_acopio))
        .route("/obras/{id}/entregas", post(entregas::registrar_entrega))
        .route(
            "/obras/{id}/ajustes",
            post(correcciones::registrar_ajuste_manual),
        )
        .route("/pagos/{id}", put(correcciones::editar_pago))
        .route("/pagos/{id}/pdf", get(documentos::pdf_pago))
        .route("/acopios/{id}", put(correcciones::editar_acopio))
        .route("/acopios/{id}/pdf", get(documentos::pdf_acopio))
        .route(
            "/acopios/{id}/devolucion",
            post(correcciones::registrar_devolucion_acopio),
        )
        .route(
            "/acopios/{id}/cambio",
            post(correcciones::registrar_cambio_acopio),
        )
        .route("/entregas", get(entregas::listar_entregas))
        .route(
            "/entregas/{id}",
            get(entregas::obtener_entrega).put(correcciones::editar_entrega),
        )
        .route("/entregas/{id}/pdf", get(documentos::pdf_entrega))
        .route(
            "/configuracion",
            get(configuracion::obtener_configuracion).put(configuracion::actualizar_configuracion),
        )
        .route(
            "/operaciones/{entidad}/{id}/anular",
            post(correcciones::anular_operacion),
        )
        .route(
            "/operaciones/{entidad}/{id}/revertir",
            post(correcciones::revertir_operacion),
        )
        .route("/correcciones", get(correcciones::listar_correcciones))
        .route("/movimientos", get(entregas::listar_movimientos))
        .route(
            "/productos",
            get(productos::listar_productos).post(productos::crear_producto),
        )
        .route("/productos/categorias", get(productos::listar_categorias))
        .route(
            "/productos/{id}",
            get(productos::obtener_producto).put(productos::actualizar_producto),
        )
        .route(
            "/productos/{id}/historial",
            get(productos::obtener_historial_precios),
        )
        .route(
            "/productos/importar/confirmar",
            post(productos::confirmar_importacion_excel),
        )
        .merge(import_preview)
        .layer(TraceLayer::new_for_http())
        .layer(CorsLayer::permissive())
        .with_state(state)
}

async fn health_handler(
    State(state): State<AppState>,
) -> Result<Json<ServerStatus>, (StatusCode, String)> {
    build_status(&state.pool).await
}

async fn version_handler(
    State(state): State<AppState>,
) -> Result<Json<ServerStatus>, (StatusCode, String)> {
    build_status(&state.pool).await
}

async fn build_status(pool: &SqlitePool) -> Result<Json<ServerStatus>, (StatusCode, String)> {
    let schema_version = current_schema_version(pool)
        .await
        .map_err(|err| (StatusCode::SERVICE_UNAVAILABLE, err.to_string()))?;

    let normalized = if schema_version.is_empty() {
        SCHEMA_VERSION.to_owned()
    } else {
        schema_version
    };

    Ok(Json(ServerStatus {
        status: "ok".to_owned(),
        app_version: APP_VERSION.to_owned(),
        min_client_version: MIN_CLIENT_VERSION.to_owned(),
        schema_version: normalized,
    }))
}
