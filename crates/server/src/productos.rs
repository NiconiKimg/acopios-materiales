use std::collections::{HashMap, HashSet};

use axum::Json;
use axum::body::Bytes;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use pedemonte_domain::{
    DomainError, OrigenPrecio, ProductoInput, es_precio_comodin, parse_lista_precios_xlsx,
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, SqlitePool};

use crate::error::ApiError;
use crate::http::AppState;

const DEFAULT_PAGE_SIZE: i64 = 30;
const MAX_PAGE_SIZE: i64 = 100;

#[derive(Debug, Deserialize)]
pub struct ListarProductosQuery {
    pub q: Option<String>,
    pub categoria: Option<String>,
    pub incluir_inactivos: Option<bool>,
    pub page: Option<u32>,
    pub page_size: Option<u32>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProductoResponse {
    pub id: i64,
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
    pub activo: bool,
    pub es_precio_comodin: bool,
    pub actualizado_en: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProductosPaginados {
    pub items: Vec<ProductoResponse>,
    pub total: i64,
    pub page: u32,
    pub page_size: u32,
    pub ultima_actualizacion: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntradaHistorialPrecio {
    pub id: i64,
    pub producto_id: i64,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
    pub vigente_desde: String,
    pub origen: OrigenPrecio,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum EstadoPreviewImportacion {
    Nuevo,
    Modificado,
    SinCambios,
    Duplicado,
    Error,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ItemPreviewImportacion {
    pub fila: u32,
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: Option<i64>,
    pub precio_con_iva_cts: Option<i64>,
    pub precio_anterior_sin_iva_cts: Option<i64>,
    pub precio_anterior_con_iva_cts: Option<i64>,
    pub producto_existente_id: Option<i64>,
    pub estado: EstadoPreviewImportacion,
    pub detalle: Option<String>,
    pub es_precio_comodin: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResumenPreviewImportacion {
    pub nuevos: usize,
    pub modificados: usize,
    pub sin_cambios: usize,
    pub ausentes: usize,
    pub duplicados: usize,
    pub errores: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct VistaPreviaImportacion {
    pub hoja: String,
    pub categorias_detectadas: usize,
    pub resumen: ResumenPreviewImportacion,
    pub items: Vec<ItemPreviewImportacion>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ResolucionImportacion {
    CrearNuevo,
    ActualizarExistente,
    Omitir,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ItemConfirmacionImportacion {
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: i64,
    pub precio_con_iva_cts: i64,
    pub producto_existente_id: Option<i64>,
    pub resolucion: ResolucionImportacion,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ConfirmarImportacionRequest {
    pub items: Vec<ItemConfirmacionImportacion>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ResultadoImportacion {
    pub creados: usize,
    pub actualizados: usize,
    pub omitidos: usize,
}

#[derive(FromRow)]
struct ProductoRow {
    id: i64,
    codigo: String,
    descripcion: String,
    categoria: Option<String>,
    precio_sin_iva_cts: i64,
    precio_con_iva_cts: i64,
    activo: i64,
    actualizado_en: String,
}

impl From<ProductoRow> for ProductoResponse {
    fn from(row: ProductoRow) -> Self {
        let es_comodin = es_precio_comodin(row.precio_sin_iva_cts, row.precio_con_iva_cts);
        Self {
            id: row.id,
            codigo: row.codigo,
            descripcion: row.descripcion,
            categoria: row.categoria,
            precio_sin_iva_cts: row.precio_sin_iva_cts,
            precio_con_iva_cts: row.precio_con_iva_cts,
            activo: row.activo != 0,
            es_precio_comodin: es_comodin,
            actualizado_en: row.actualizado_en,
        }
    }
}

#[derive(FromRow)]
struct HistorialRow {
    id: i64,
    producto_id: i64,
    precio_sin_iva_cts: i64,
    precio_con_iva_cts: i64,
    vigente_desde: String,
    origen: String,
}

impl TryFrom<HistorialRow> for EntradaHistorialPrecio {
    type Error = DomainError;

    fn try_from(row: HistorialRow) -> Result<Self, Self::Error> {
        Ok(Self {
            id: row.id,
            producto_id: row.producto_id,
            precio_sin_iva_cts: row.precio_sin_iva_cts,
            precio_con_iva_cts: row.precio_con_iva_cts,
            vigente_desde: row.vigente_desde,
            origen: OrigenPrecio::try_from(row.origen.as_str())?,
        })
    }
}

pub async fn listar_productos(
    State(state): State<AppState>,
    Query(query): Query<ListarProductosQuery>,
) -> Result<Json<ProductosPaginados>, ApiError> {
    let page = query.page.unwrap_or(1).max(1);
    let page_size =
        i64::from(query.page_size.unwrap_or(DEFAULT_PAGE_SIZE as u32)).clamp(1, MAX_PAGE_SIZE);
    let offset = (i64::from(page) - 1) * page_size;
    let incluir_inactivos = query.incluir_inactivos.unwrap_or(false);
    let pattern = query
        .q
        .as_deref()
        .map(crate::search::normalize_query)
        .filter(|s| !s.is_empty())
        .map(|s| format!("%{s}%"));
    let categoria = query
        .categoria
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let norm_codigo = crate::search::sql_norm("p.codigo");
    let norm_desc = crate::search::sql_norm("p.descripcion");
    let norm_cat = crate::search::sql_norm("COALESCE(p.categoria, '')");
    let where_sql = format!(
        "WHERE (?1 = 1 OR p.activo = 1)
           AND (?2 IS NULL OR p.categoria = ?2)
           AND (
               ?3 IS NULL
               OR {norm_codigo} LIKE ?3
               OR {norm_desc} LIKE ?3
               OR {norm_cat} LIKE ?3
           )"
    );

    let count_sql = format!("SELECT COUNT(*) FROM productos p {where_sql}");
    let total: i64 = sqlx::query_scalar(&count_sql)
        .bind(i64::from(incluir_inactivos))
        .bind(categoria)
        .bind(pattern.as_deref())
        .fetch_one(&state.pool())
        .await?;

    let data_sql = format!(
        "SELECT id, codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en
         FROM productos p
         {where_sql}
         ORDER BY p.activo DESC, p.descripcion ASC, p.codigo ASC
         LIMIT ?4 OFFSET ?5"
    );
    let rows: Vec<ProductoRow> = sqlx::query_as(&data_sql)
        .bind(i64::from(incluir_inactivos))
        .bind(categoria)
        .bind(pattern.as_deref())
        .bind(page_size)
        .bind(offset)
        .fetch_all(&state.pool())
        .await?;

    let ultima_actualizacion: Option<String> =
        sqlx::query_scalar("SELECT MAX(actualizado_en) FROM productos")
            .fetch_one(&state.pool())
            .await?;

    Ok(Json(ProductosPaginados {
        items: rows.into_iter().map(ProductoResponse::from).collect(),
        total,
        page,
        page_size: page_size as u32,
        ultima_actualizacion,
    }))
}

pub async fn listar_categorias(
    State(state): State<AppState>,
) -> Result<Json<Vec<String>>, ApiError> {
    let categorias: Vec<String> = sqlx::query_scalar(
        "SELECT DISTINCT categoria
         FROM productos
         WHERE categoria IS NOT NULL AND trim(categoria) != ''
         ORDER BY categoria ASC",
    )
    .fetch_all(&state.pool())
    .await?;

    Ok(Json(categorias))
}

pub async fn obtener_producto(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<ProductoResponse>, ApiError> {
    let producto = buscar_producto_por_id(&state.pool(), id).await?;
    Ok(Json(producto))
}

pub async fn obtener_historial_precios(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<Json<Vec<EntradaHistorialPrecio>>, ApiError> {
    let _ = buscar_producto_por_id(&state.pool(), id).await?;
    let rows: Vec<HistorialRow> = sqlx::query_as(
        "SELECT id, producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
         FROM historial_precios
         WHERE producto_id = ?1
         ORDER BY vigente_desde DESC, id DESC",
    )
    .bind(id)
    .fetch_all(&state.pool())
    .await?;

    rows.into_iter()
        .map(EntradaHistorialPrecio::try_from)
        .collect::<Result<Vec<_>, _>>()
        .map(Json)
        .map_err(ApiError::from)
}

pub async fn crear_producto(
    State(state): State<AppState>,
    Json(input): Json<ProductoInput>,
) -> Result<(StatusCode, Json<ProductoResponse>), ApiError> {
    let validado = input.validar()?;
    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;

    let result = sqlx::query(
        "INSERT INTO productos (
             codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en
         ) VALUES (
             ?1, ?2, ?3, ?4, ?5, ?6,
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         )",
    )
    .bind(&validado.codigo)
    .bind(&validado.descripcion)
    .bind(validado.categoria.as_deref())
    .bind(validado.precio_sin_iva_cts)
    .bind(validado.precio_con_iva_cts)
    .bind(i64::from(validado.activo))
    .execute(&mut *tx)
    .await?;

    let producto_id = result.last_insert_rowid();
    sqlx::query(
        "INSERT INTO historial_precios (
             producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
         ) VALUES (
             ?1, ?2, ?3,
             strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
             ?4
         )",
    )
    .bind(producto_id)
    .bind(validado.precio_sin_iva_cts)
    .bind(validado.precio_con_iva_cts)
    .bind(OrigenPrecio::Alta.as_str())
    .execute(&mut *tx)
    .await?;

    tx.commit().await?;
    let producto = buscar_producto_por_id(&state.pool(), producto_id).await?;
    Ok((StatusCode::CREATED, Json(producto)))
}

pub async fn actualizar_producto(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<ProductoInput>,
) -> Result<Json<ProductoResponse>, ApiError> {
    let validado = input.validar()?;
    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;

    let actual: Option<(i64, i64)> = sqlx::query_as(
        "SELECT precio_sin_iva_cts, precio_con_iva_cts FROM productos WHERE id = ?1",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?;

    let (prev_sin_iva, prev_con_iva) = actual.ok_or(DomainError::ProductoNoEncontrado(id))?;

    sqlx::query(
        "UPDATE productos
         SET codigo = ?1,
             descripcion = ?2,
             categoria = ?3,
             precio_sin_iva_cts = ?4,
             precio_con_iva_cts = ?5,
             activo = ?6,
             actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
         WHERE id = ?7",
    )
    .bind(&validado.codigo)
    .bind(&validado.descripcion)
    .bind(validado.categoria.as_deref())
    .bind(validado.precio_sin_iva_cts)
    .bind(validado.precio_con_iva_cts)
    .bind(i64::from(validado.activo))
    .bind(id)
    .execute(&mut *tx)
    .await?;

    if prev_sin_iva != validado.precio_sin_iva_cts || prev_con_iva != validado.precio_con_iva_cts {
        sqlx::query(
            "INSERT INTO historial_precios (
                 producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
             ) VALUES (
                 ?1, ?2, ?3,
                 strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
                 ?4
             )",
        )
        .bind(id)
        .bind(validado.precio_sin_iva_cts)
        .bind(validado.precio_con_iva_cts)
        .bind(OrigenPrecio::Edicion.as_str())
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    let producto = buscar_producto_por_id(&state.pool(), id).await?;
    Ok(Json(producto))
}

pub async fn previsualizar_importacion_excel(
    State(state): State<AppState>,
    body: Bytes,
) -> Result<Json<VistaPreviaImportacion>, ApiError> {
    let planilla = parse_lista_precios_xlsx(&body)?;

    let existentes: Vec<ProductoRow> = sqlx::query_as(
        "SELECT id, codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en
         FROM productos",
    )
    .fetch_all(&state.pool())
    .await?;

    let mut por_codigo: HashMap<String, Vec<&ProductoRow>> = HashMap::new();
    for prod in &existentes {
        por_codigo
            .entry(prod.codigo.clone())
            .or_default()
            .push(prod);
    }

    let mut conteo_codigo_cat: HashMap<(String, String), usize> = HashMap::new();
    for fila in &planilla.filas {
        if fila.error.is_none() && !fila.codigo.is_empty() {
            let key = (fila.codigo.clone(), norm_key(fila.categoria.as_deref()));
            *conteo_codigo_cat.entry(key).or_insert(0) += 1;
        }
    }

    let mut codigos_en_planilla: HashSet<String> = HashSet::new();
    let mut items: Vec<ItemPreviewImportacion> = Vec::with_capacity(planilla.filas.len());
    let mut nuevos = 0usize;
    let mut modificados = 0usize;
    let mut sin_cambios = 0usize;
    let mut duplicados = 0usize;
    let mut errores = 0usize;

    for fila in planilla.filas {
        if !fila.codigo.is_empty() {
            codigos_en_planilla.insert(fila.codigo.clone());
        }

        if let Some(msg) = fila.error {
            errores += 1;
            items.push(ItemPreviewImportacion {
                fila: fila.fila,
                codigo: fila.codigo,
                descripcion: fila.descripcion,
                categoria: fila.categoria,
                precio_sin_iva_cts: fila.precio_sin_iva_cts,
                precio_con_iva_cts: fila.precio_con_iva_cts,
                precio_anterior_sin_iva_cts: None,
                precio_anterior_con_iva_cts: None,
                producto_existente_id: None,
                estado: EstadoPreviewImportacion::Error,
                detalle: Some(msg),
                es_precio_comodin: false,
            });
            continue;
        }

        let sin_iva = fila.precio_sin_iva_cts.unwrap_or(0);
        let con_iva = fila.precio_con_iva_cts.unwrap_or(0);
        let es_comodin = es_precio_comodin(sin_iva, con_iva);
        let coincidencias = por_codigo.get(&fila.codigo);

        let cat_key = norm_key(fila.categoria.as_deref());
        let desc_key = norm_key(Some(fila.descripcion.as_str()));
        let unico_en_cat = conteo_codigo_cat
            .get(&(fila.codigo.clone(), cat_key.clone()))
            .copied()
            .unwrap_or(0)
            == 1;

        let match_exacto = if unico_en_cat {
            coincidencias.and_then(|list| {
                let por_cat: Vec<&ProductoRow> = list
                    .iter()
                    .copied()
                    .filter(|p| norm_key(p.categoria.as_deref()) == cat_key)
                    .collect();
                if por_cat.len() == 1 {
                    return por_cat.first().copied();
                }
                let por_desc: Vec<&ProductoRow> = list
                    .iter()
                    .copied()
                    .filter(|p| norm_key(Some(p.descripcion.as_str())) == desc_key)
                    .collect();
                if por_desc.len() == 1 {
                    return por_desc.first().copied();
                }
                None
            })
        } else {
            None
        };

        if let Some(existente) = match_exacto {
            let cambio = existente.precio_sin_iva_cts != sin_iva
                || existente.precio_con_iva_cts != con_iva
                || existente.descripcion != fila.descripcion
                || existente.categoria != fila.categoria;
            if cambio {
                modificados += 1;
                items.push(ItemPreviewImportacion {
                    fila: fila.fila,
                    codigo: fila.codigo,
                    descripcion: fila.descripcion,
                    categoria: fila.categoria,
                    precio_sin_iva_cts: Some(sin_iva),
                    precio_con_iva_cts: Some(con_iva),
                    precio_anterior_sin_iva_cts: Some(existente.precio_sin_iva_cts),
                    precio_anterior_con_iva_cts: Some(existente.precio_con_iva_cts),
                    producto_existente_id: Some(existente.id),
                    estado: EstadoPreviewImportacion::Modificado,
                    detalle: None,
                    es_precio_comodin: es_comodin,
                });
            } else {
                sin_cambios += 1;
                items.push(ItemPreviewImportacion {
                    fila: fila.fila,
                    codigo: fila.codigo,
                    descripcion: fila.descripcion,
                    categoria: fila.categoria,
                    precio_sin_iva_cts: Some(sin_iva),
                    precio_con_iva_cts: Some(con_iva),
                    precio_anterior_sin_iva_cts: Some(existente.precio_sin_iva_cts),
                    precio_anterior_con_iva_cts: Some(existente.precio_con_iva_cts),
                    producto_existente_id: Some(existente.id),
                    estado: EstadoPreviewImportacion::SinCambios,
                    detalle: None,
                    es_precio_comodin: es_comodin,
                });
            }
            continue;
        }

        if fila.es_duplicado_en_archivo {
            duplicados += 1;
            let detalle = if unico_en_cat {
                "Código compartido con otros productos de la planilla (distinta categoría)"
            } else {
                "Código y categoría repetidos en la planilla"
            };
            items.push(ItemPreviewImportacion {
                fila: fila.fila,
                codigo: fila.codigo,
                descripcion: fila.descripcion,
                categoria: fila.categoria,
                precio_sin_iva_cts: Some(sin_iva),
                precio_con_iva_cts: Some(con_iva),
                precio_anterior_sin_iva_cts: None,
                precio_anterior_con_iva_cts: None,
                producto_existente_id: None,
                estado: EstadoPreviewImportacion::Duplicado,
                detalle: Some(detalle.to_owned()),
                es_precio_comodin: es_comodin,
            });
            continue;
        }

        match coincidencias.map(Vec::as_slice) {
            None | Some([]) => {
                nuevos += 1;
                items.push(ItemPreviewImportacion {
                    fila: fila.fila,
                    codigo: fila.codigo,
                    descripcion: fila.descripcion,
                    categoria: fila.categoria,
                    precio_sin_iva_cts: Some(sin_iva),
                    precio_con_iva_cts: Some(con_iva),
                    precio_anterior_sin_iva_cts: None,
                    precio_anterior_con_iva_cts: None,
                    producto_existente_id: None,
                    estado: EstadoPreviewImportacion::Nuevo,
                    detalle: None,
                    es_precio_comodin: es_comodin,
                });
            }
            Some([existente]) => {
                let cambio = existente.precio_sin_iva_cts != sin_iva
                    || existente.precio_con_iva_cts != con_iva
                    || existente.descripcion != fila.descripcion
                    || existente.categoria != fila.categoria;
                if cambio {
                    modificados += 1;
                    items.push(ItemPreviewImportacion {
                        fila: fila.fila,
                        codigo: fila.codigo,
                        descripcion: fila.descripcion,
                        categoria: fila.categoria,
                        precio_sin_iva_cts: Some(sin_iva),
                        precio_con_iva_cts: Some(con_iva),
                        precio_anterior_sin_iva_cts: Some(existente.precio_sin_iva_cts),
                        precio_anterior_con_iva_cts: Some(existente.precio_con_iva_cts),
                        producto_existente_id: Some(existente.id),
                        estado: EstadoPreviewImportacion::Modificado,
                        detalle: None,
                        es_precio_comodin: es_comodin,
                    });
                } else {
                    sin_cambios += 1;
                    items.push(ItemPreviewImportacion {
                        fila: fila.fila,
                        codigo: fila.codigo,
                        descripcion: fila.descripcion,
                        categoria: fila.categoria,
                        precio_sin_iva_cts: Some(sin_iva),
                        precio_con_iva_cts: Some(con_iva),
                        precio_anterior_sin_iva_cts: Some(existente.precio_sin_iva_cts),
                        precio_anterior_con_iva_cts: Some(existente.precio_con_iva_cts),
                        producto_existente_id: Some(existente.id),
                        estado: EstadoPreviewImportacion::SinCambios,
                        detalle: None,
                        es_precio_comodin: es_comodin,
                    });
                }
            }
            Some(varios) => {
                duplicados += 1;
                let first = varios.first().copied();
                items.push(ItemPreviewImportacion {
                    fila: fila.fila,
                    codigo: fila.codigo,
                    descripcion: fila.descripcion,
                    categoria: fila.categoria,
                    precio_sin_iva_cts: Some(sin_iva),
                    precio_con_iva_cts: Some(con_iva),
                    precio_anterior_sin_iva_cts: first.map(|p| p.precio_sin_iva_cts),
                    precio_anterior_con_iva_cts: first.map(|p| p.precio_con_iva_cts),
                    producto_existente_id: first.map(|p| p.id),
                    estado: EstadoPreviewImportacion::Duplicado,
                    detalle: Some(
                        "Existen varios productos en el catálogo con este código".to_owned(),
                    ),
                    es_precio_comodin: es_comodin,
                });
            }
        }
    }

    let ausentes = existentes
        .iter()
        .filter(|p| !codigos_en_planilla.contains(&p.codigo))
        .count();

    Ok(Json(VistaPreviaImportacion {
        hoja: planilla.hoja,
        categorias_detectadas: planilla.categorias_detectadas,
        resumen: ResumenPreviewImportacion {
            nuevos,
            modificados,
            sin_cambios,
            ausentes,
            duplicados,
            errores,
        },
        items,
    }))
}

pub async fn confirmar_importacion_excel(
    State(state): State<AppState>,
    Json(payload): Json<ConfirmarImportacionRequest>,
) -> Result<Json<ResultadoImportacion>, ApiError> {
    let mut tx = state.pool().begin_with("BEGIN IMMEDIATE").await?;
    let mut creados = 0usize;
    let mut actualizados = 0usize;
    let mut omitidos = 0usize;

    for item in payload.items {
        if item.resolucion == ResolucionImportacion::Omitir {
            omitidos += 1;
            continue;
        }

        let validado = ProductoInput {
            codigo: item.codigo,
            descripcion: item.descripcion,
            categoria: item.categoria,
            precio_sin_iva_cts: item.precio_sin_iva_cts,
            precio_con_iva_cts: item.precio_con_iva_cts,
            activo: Some(true),
        }
        .validar()?;

        match item.resolucion {
            ResolucionImportacion::CrearNuevo => {
                let res = sqlx::query(
                    "INSERT INTO productos (
                         codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en
                     ) VALUES (
                         ?1, ?2, ?3, ?4, ?5, 1,
                         strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                     )",
                )
                .bind(&validado.codigo)
                .bind(&validado.descripcion)
                .bind(validado.categoria.as_deref())
                .bind(validado.precio_sin_iva_cts)
                .bind(validado.precio_con_iva_cts)
                .execute(&mut *tx)
                .await?;

                sqlx::query(
                    "INSERT INTO historial_precios (
                         producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
                     ) VALUES (
                         ?1, ?2, ?3,
                         strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
                         ?4
                     )",
                )
                .bind(res.last_insert_rowid())
                .bind(validado.precio_sin_iva_cts)
                .bind(validado.precio_con_iva_cts)
                .bind(OrigenPrecio::Importacion.as_str())
                .execute(&mut *tx)
                .await?;

                creados += 1;
            }
            ResolucionImportacion::ActualizarExistente => {
                let prod_id = item.producto_existente_id.ok_or_else(|| {
                    ApiError::new(
                        StatusCode::BAD_REQUEST,
                        "Falta el producto existente para aplicar la actualización",
                    )
                })?;

                let actual: Option<(i64, i64)> = sqlx::query_as(
                    "SELECT precio_sin_iva_cts, precio_con_iva_cts FROM productos WHERE id = ?1",
                )
                .bind(prod_id)
                .fetch_optional(&mut *tx)
                .await?;
                let (prev_sin, prev_con) =
                    actual.ok_or(DomainError::ProductoNoEncontrado(prod_id))?;

                sqlx::query(
                    "UPDATE productos
                     SET codigo = ?1,
                         descripcion = ?2,
                         categoria = ?3,
                         precio_sin_iva_cts = ?4,
                         precio_con_iva_cts = ?5,
                         actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
                     WHERE id = ?6",
                )
                .bind(&validado.codigo)
                .bind(&validado.descripcion)
                .bind(validado.categoria.as_deref())
                .bind(validado.precio_sin_iva_cts)
                .bind(validado.precio_con_iva_cts)
                .bind(prod_id)
                .execute(&mut *tx)
                .await?;

                if prev_sin != validado.precio_sin_iva_cts
                    || prev_con != validado.precio_con_iva_cts
                {
                    sqlx::query(
                        "INSERT INTO historial_precios (
                             producto_id, precio_sin_iva_cts, precio_con_iva_cts, vigente_desde, origen
                         ) VALUES (
                             ?1, ?2, ?3,
                             strftime('%Y-%m-%dT%H:%M:%SZ', 'now'),
                             ?4
                         )",
                    )
                    .bind(prod_id)
                    .bind(validado.precio_sin_iva_cts)
                    .bind(validado.precio_con_iva_cts)
                    .bind(OrigenPrecio::Importacion.as_str())
                    .execute(&mut *tx)
                    .await?;
                }

                actualizados += 1;
            }
            ResolucionImportacion::Omitir => {}
        }
    }

    tx.commit().await?;
    Ok(Json(ResultadoImportacion {
        creados,
        actualizados,
        omitidos,
    }))
}

fn norm_key(value: Option<&str>) -> String {
    value.unwrap_or("").trim().to_uppercase()
}

async fn buscar_producto_por_id(pool: &SqlitePool, id: i64) -> Result<ProductoResponse, ApiError> {
    let row: Option<ProductoRow> = sqlx::query_as(
        "SELECT id, codigo, descripcion, categoria, precio_sin_iva_cts, precio_con_iva_cts, activo, actualizado_en
         FROM productos
         WHERE id = ?1",
    )
    .bind(id)
    .fetch_optional(pool)
    .await?;

    match row {
        Some(r) => Ok(ProductoResponse::from(r)),
        None => Err(DomainError::ProductoNoEncontrado(id).into()),
    }
}
