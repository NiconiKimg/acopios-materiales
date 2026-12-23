use std::fs;
use std::path::Path;

use axum::Json;
use axum::body::Body;
use axum::extract::{Path as AxumPath, State};
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};

use crate::http::AppState;

fn is_safe_update_filename(name: &str) -> bool {
    !name.is_empty()
        && !name.contains('/')
        && !name.contains('\\')
        && !name.contains("..")
        && !name.contains('\0')
}

fn serve_update_file(
    data_dir: &Path,
    filename: &str,
    content_type: &'static str,
) -> Result<Response, (StatusCode, Json<serde_json::Value>)> {
    if !is_safe_update_filename(filename) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "error": "Nombre de archivo inválido." })),
        ));
    }

    let path = data_dir.join("updates").join(filename);
    let bytes = fs::read(&path).map_err(|_| {
        (
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({
                "error": "No hay paquetes de actualización local disponibles en el servidor."
            })),
        )
    })?;

    Ok((
        [(header::CONTENT_TYPE, HeaderValue::from_static(content_type))],
        Body::from(bytes),
    )
        .into_response())
}

pub async fn obtener_latest_json_handler(
    State(state): State<AppState>,
) -> Result<Response, (StatusCode, Json<serde_json::Value>)> {
    serve_update_file(state.data_dir(), "latest.json", "application/json")
}

pub async fn descargar_archivo_update_handler(
    State(state): State<AppState>,
    AxumPath(archivo): AxumPath<String>,
) -> Result<Response, (StatusCode, Json<serde_json::Value>)> {
    let ct = if archivo.ends_with(".json") {
        "application/json"
    } else if archivo.ends_with(".sig") {
        "text/plain; charset=utf-8"
    } else {
        "application/octet-stream"
    };
    serve_update_file(state.data_dir(), &archivo, ct)
}
