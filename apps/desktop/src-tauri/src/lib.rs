#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

#[tauri::command]
fn obtener_equipo() -> String {
    resolve_hostname(
        std::env::var("COMPUTERNAME").ok(),
        std::env::var("HOSTNAME").ok(),
    )
}

fn resolve_hostname(computer_name: Option<String>, hostname: Option<String>) -> String {
    computer_name
        .or(hostname)
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "equipo-desconocido".to_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![obtener_equipo])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        eprintln!("Error al iniciar la aplicación: {err}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::resolve_hostname;

    #[test]
    fn resuelve_nombre_de_equipo_con_fallback_seguro() {
        assert_eq!(
            resolve_hostname(Some("  PC-MOSTRADOR  ".to_owned()), None),
            "PC-MOSTRADOR"
        );
        assert_eq!(
            resolve_hostname(None, Some("linux-dev".to_owned())),
            "linux-dev"
        );
        assert_eq!(
            resolve_hostname(Some("   ".to_owned()), None),
            "equipo-desconocido"
        );
        assert_eq!(resolve_hostname(None, None), "equipo-desconocido");
    }
}
