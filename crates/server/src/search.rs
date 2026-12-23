/// Normaliza una consulta eliminando espacios extremos, pasando a minúsculas y quitando tildes/eñes.
#[must_use]
pub fn normalize_query(input: &str) -> String {
    input
        .trim()
        .chars()
        .map(|ch| match ch {
            'á' | 'Á' | 'à' | 'À' | 'ä' | 'Ä' | 'â' | 'Â' => 'a',
            'é' | 'É' | 'è' | 'È' | 'ë' | 'Ë' | 'ê' | 'Ê' => 'e',
            'í' | 'Í' | 'ì' | 'Ì' | 'ï' | 'Ï' | 'î' | 'Î' => 'i',
            'ó' | 'Ó' | 'ò' | 'Ò' | 'ö' | 'Ö' | 'ô' | 'Ô' => 'o',
            'ú' | 'Ú' | 'ù' | 'Ù' | 'ü' | 'Ü' | 'û' | 'Û' => 'u',
            'ñ' | 'Ñ' => 'n',
            other => other.to_ascii_lowercase(),
        })
        .collect()
}

/// Genera una expresión SQLite compatible sin extensiones que normaliza mayúsculas ASCII y tildes en español.
#[must_use]
pub fn sql_norm(expr: &str) -> String {
    // SQLite lower() solo convierte ASCII, por eso reemplazamos tildes y Ñ en minúsculas y mayúsculas.
    format!(
        "replace(replace(replace(replace(replace(replace(replace(\
         replace(replace(replace(replace(replace(replace(replace(\
         lower({expr}),\
         'á','a'),'é','e'),'í','i'),'ó','o'),'ú','u'),'ü','u'),'ñ','n'),\
         'Á','a'),'É','e'),'Í','i'),'Ó','o'),'Ú','u'),'Ü','u'),'Ñ','n')"
    )
}
