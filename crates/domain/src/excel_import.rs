use std::collections::HashMap;
use std::io::Cursor;

use calamine::{Data, Reader, open_workbook_auto_from_rs};
use serde::{Deserialize, Serialize};

use crate::DomainError;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct FilaExcelParseada {
    pub fila: u32,
    pub codigo: String,
    pub descripcion: String,
    pub categoria: Option<String>,
    pub precio_sin_iva_cts: Option<i64>,
    pub precio_con_iva_cts: Option<i64>,
    pub es_duplicado_en_archivo: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct PlanillaExcelLeida {
    pub hoja: String,
    pub categorias_detectadas: usize,
    pub filas: Vec<FilaExcelParseada>,
}

struct ColumnMap {
    header_row: usize,
    codigo: usize,
    denominacion: usize,
    presentacion: Option<usize>,
    sin_iva: usize,
    con_iva: usize,
}

/// Parsea una lista de precios Excel en memoria normalizando códigos, categorías y centavos exactos.
pub fn parse_lista_precios_xlsx(bytes: &[u8]) -> Result<PlanillaExcelLeida, DomainError> {
    if bytes.is_empty() {
        return Err(DomainError::ArchivoExcelInvalido(
            "El archivo seleccionado está vacío".to_owned(),
        ));
    }

    let mut workbook = open_workbook_auto_from_rs(Cursor::new(bytes))
        .map_err(|err| DomainError::ArchivoExcelInvalido(err.to_string()))?;

    let sheet_names = workbook.sheet_names();
    let mut selected: Option<(String, calamine::Range<Data>)> = None;

    for name in sheet_names {
        if let Ok(range) = workbook.worksheet_range(&name)
            && !range.is_empty()
        {
            selected = Some((name, range));
            break;
        }
    }

    let (hoja, range) = selected.ok_or_else(|| {
        DomainError::ArchivoExcelInvalido("La planilla no contiene hojas con datos".to_owned())
    })?;

    let rows: Vec<&[Data]> = range.rows().collect();
    let cols = detect_header(&rows).ok_or_else(|| {
        DomainError::ArchivoExcelInvalido(
            "No se encontraron las columnas esperadas (Código, Denominación, Precio s/IVA, Precio c/IVA)".to_owned(),
        )
    })?;

    let mut categoria_actual: Option<String> = None;
    let mut categorias_detectadas: usize = 0;
    let mut filas: Vec<FilaExcelParseada> = Vec::new();
    let mut conteo_codigos: HashMap<String, usize> = HashMap::new();

    for (idx, row) in rows.iter().enumerate().skip(cols.header_row + 1) {
        let raw_codigo = cell_text(row.get(cols.codigo));
        let raw_desc = cell_text(row.get(cols.denominacion));
        let raw_pres = cols
            .presentacion
            .map(|c| cell_text(row.get(c)))
            .unwrap_or_default();
        let raw_sin_iva = row.get(cols.sin_iva);
        let raw_con_iva = row.get(cols.con_iva);

        let sin_iva_empty = is_empty_cell(raw_sin_iva);
        let con_iva_empty = is_empty_cell(raw_con_iva);

        if raw_codigo.is_empty() && raw_desc.is_empty() && sin_iva_empty && con_iva_empty {
            continue;
        }

        // Fila separadora de categoría: solo tiene texto en denominación y sin precios ni código.
        if raw_codigo.is_empty() && !raw_desc.is_empty() && sin_iva_empty && con_iva_empty {
            categoria_actual = Some(raw_desc);
            categorias_detectadas += 1;
            continue;
        }

        let fila_num = u32::try_from(idx + 1).unwrap_or(u32::MAX);
        let descripcion = if raw_pres.is_empty() {
            raw_desc
        } else {
            format!("{raw_desc} {raw_pres}")
        };

        let mut errores: Vec<String> = Vec::new();
        if raw_codigo.is_empty() {
            errores.push("Falta el código del producto".to_owned());
        }
        if descripcion.is_empty() {
            errores.push("Falta la denominación del producto".to_owned());
        }

        let precio_sin_iva_cts = match parse_price_cents(raw_sin_iva) {
            Ok(Some(v)) => Some(v),
            Ok(None) => {
                errores.push("Falta Precio s/IVA".to_owned());
                None
            }
            Err(msg) => {
                errores.push(format!("Precio s/IVA inválido: {msg}"));
                None
            }
        };

        let precio_con_iva_cts = match parse_price_cents(raw_con_iva) {
            Ok(Some(v)) => Some(v),
            Ok(None) => {
                errores.push("Falta Precio c/IVA".to_owned());
                None
            }
            Err(msg) => {
                errores.push(format!("Precio c/IVA inválido: {msg}"));
                None
            }
        };

        if !raw_codigo.is_empty() {
            *conteo_codigos.entry(raw_codigo.clone()).or_insert(0) += 1;
        }

        let error = if errores.is_empty() {
            None
        } else {
            Some(errores.join("; "))
        };

        filas.push(FilaExcelParseada {
            fila: fila_num,
            codigo: raw_codigo,
            descripcion,
            categoria: categoria_actual.clone(),
            precio_sin_iva_cts,
            precio_con_iva_cts,
            es_duplicado_en_archivo: false,
            error,
        });
    }

    for fila in &mut filas {
        if !fila.codigo.is_empty() && conteo_codigos.get(&fila.codigo).copied().unwrap_or(0) > 1 {
            fila.es_duplicado_en_archivo = true;
        }
    }

    if filas.is_empty() {
        return Err(DomainError::ArchivoExcelInvalido(
            "La planilla no contiene filas de productos importables".to_owned(),
        ));
    }

    Ok(PlanillaExcelLeida {
        hoja,
        categorias_detectadas,
        filas,
    })
}

fn detect_header(rows: &[&[Data]]) -> Option<ColumnMap> {
    for (row_idx, row) in rows.iter().enumerate().take(40) {
        let mut codigo = None;
        let mut denominacion = None;
        let mut presentacion = None;
        let mut sin_iva = None;
        let mut con_iva = None;

        for (col_idx, cell) in row.iter().enumerate() {
            let norm = normalize_header(&cell_text(Some(cell)));
            if norm == "codigo" {
                codigo = Some(col_idx);
            } else if norm == "denominacion" || norm == "descripcion" {
                denominacion = Some(col_idx);
            } else if norm == "presentacion" {
                presentacion = Some(col_idx);
            } else if norm.contains("s/iva") || norm.contains("sin iva") {
                sin_iva = Some(col_idx);
            } else if norm.contains("c/iva") || norm.contains("con iva") {
                con_iva = Some(col_idx);
            }
        }

        if let (Some(codigo), Some(denominacion), Some(sin_iva), Some(con_iva)) =
            (codigo, denominacion, sin_iva, con_iva)
        {
            return Some(ColumnMap {
                header_row: row_idx,
                codigo,
                denominacion,
                presentacion,
                sin_iva,
                con_iva,
            });
        }
    }
    None
}

fn normalize_header(input: &str) -> String {
    input
        .trim()
        .to_lowercase()
        .replace(['á', 'à'], "a")
        .replace(['é', 'è'], "e")
        .replace(['í', 'ì'], "i")
        .replace(['ó', 'ò'], "o")
        .replace(['ú', 'ù'], "u")
}

fn is_empty_cell(cell: Option<&Data>) -> bool {
    match cell {
        None | Some(Data::Empty) => true,
        Some(Data::String(s)) => s.trim().is_empty(),
        _ => false,
    }
}

fn cell_text(cell: Option<&Data>) -> String {
    match cell {
        None | Some(Data::Empty) => String::new(),
        Some(Data::String(s)) => s.trim().to_owned(),
        Some(Data::Int(v)) => v.to_string(),
        Some(Data::Float(v)) => {
            if v.fract() == 0.0 {
                format!("{:.0}", v)
            } else {
                v.to_string()
            }
        }
        Some(Data::Bool(b)) => b.to_string(),
        Some(Data::DateTime(dt)) => dt.to_string(),
        Some(Data::DateTimeIso(s) | Data::DurationIso(s)) => s.trim().to_owned(),
        Some(Data::Error(_)) => String::new(),
    }
}

/// Convierte un valor numérico o texto de Excel a centavos evitando desvíos IEEE-754.
pub fn parse_price_cents(cell: Option<&Data>) -> Result<Option<i64>, String> {
    match cell {
        None | Some(Data::Empty) => Ok(None),
        Some(Data::Int(v)) => {
            if *v < 0 {
                return Err("no puede ser negativo".to_owned());
            }
            v.checked_mul(100)
                .map(Some)
                .ok_or_else(|| "valor fuera de rango".to_owned())
        }
        Some(Data::Float(v)) => {
            if !v.is_finite() {
                return Err("no es un número válido".to_owned());
            }
            if *v < 0.0 {
                return Err("no puede ser negativo".to_owned());
            }
            let cents = (*v * 100.0).round();
            if cents > i64::MAX as f64 {
                return Err("valor fuera de rango".to_owned());
            }
            Ok(Some(cents as i64))
        }
        Some(Data::String(s)) => parse_price_str_cents(s),
        _ => Err("formato de celda no numérico".to_owned()),
    }
}

fn parse_price_str_cents(raw: &str) -> Result<Option<i64>, String> {
    let cleaned = raw.trim().replace(['$', ' '], "");
    if cleaned.is_empty() {
        return Ok(None);
    }
    if cleaned.starts_with('-') {
        return Err("no puede ser negativo".to_owned());
    }

    // Soportar tanto "1.239,67" (formato AR) como "1239.67".
    let normalized = match (cleaned.rfind(','), cleaned.rfind('.')) {
        (Some(comma), Some(dot)) if comma > dot => cleaned.replace('.', "").replace(',', "."),
        (Some(_), None) => cleaned.replace(',', "."),
        (Some(_), Some(_)) => cleaned.replace(',', ""),
        _ => cleaned,
    };

    let value: f64 = normalized
        .parse()
        .map_err(|_| "no es un número válido".to_owned())?;
    if !value.is_finite() || value < 0.0 {
        return Err("no es un importe válido".to_owned());
    }
    let cents = (value * 100.0).round();
    if cents > i64::MAX as f64 {
        return Err("valor fuera de rango".to_owned());
    }
    Ok(Some(cents as i64))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parsea_precios_eliminando_artefactos_float_y_formatos_ar() {
        assert_eq!(
            parse_price_cents(Some(&Data::Float(1239.6699999999998))),
            Ok(Some(123_967))
        );
        assert_eq!(parse_price_cents(Some(&Data::Float(0.01))), Ok(Some(1)));
        assert_eq!(parse_price_cents(Some(&Data::Int(1500))), Ok(Some(150_000)));
        assert_eq!(
            parse_price_cents(Some(&Data::String("$ 1.239,67".to_owned()))),
            Ok(Some(123_967))
        );
        assert_eq!(
            parse_price_cents(Some(&Data::String("1239.67".to_owned()))),
            Ok(Some(123_967))
        );
        assert_eq!(
            parse_price_cents(Some(&Data::Float(-5.0))),
            Err("no puede ser negativo".to_owned())
        );
        assert_eq!(
            parse_price_cents(Some(&Data::String("   ".to_owned()))),
            Ok(None)
        );
    }

    #[test]
    fn rechaza_archivo_vacio_o_corrupto() {
        assert!(parse_lista_precios_xlsx(&[]).is_err());
        assert!(parse_lista_precios_xlsx(b"no es un excel").is_err());
    }

    #[test]
    fn parsea_lista_real_si_esta_disponible() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("..")
            .join("..")
            .join("LISTA0112.xlsx");
        if !path.exists() {
            return;
        }
        let bytes = std::fs::read(&path).expect("lectura LISTA0112.xlsx");
        let parsed = parse_lista_precios_xlsx(&bytes).expect("parseo correcto");

        assert!(parsed.categorias_detectadas >= 90);
        assert!(parsed.filas.len() >= 2100);
        assert!(parsed.filas.iter().all(|f| f.error.is_none()));
        assert!(parsed.filas.iter().any(|f| f.es_duplicado_en_archivo));
        assert!(parsed.filas.iter().any(|f| f.precio_con_iva_cts == Some(1)));
    }
}
