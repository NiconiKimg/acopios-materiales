#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

use std::collections::HashSet;
use std::net::UdpSocket;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

const DEFAULT_DISCOVERY_PORT: u16 = 3031;
const DISCOVERY_MAGIC: &[u8] = b"PEDEMONTE_DISCOVER";

#[derive(Debug, Clone, Deserialize)]
struct DiscoveryResponse {
    service: String,
    hostname: String,
    http_port: u16,
    app_version: String,
    schema_version: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ServidorLan {
    pub hostname: String,
    pub ip: String,
    pub url: String,
    pub app_version: String,
    pub schema_version: String,
}

#[tauri::command]
fn obtener_equipo() -> String {
    resolve_hostname(
        std::env::var("COMPUTERNAME").ok(),
        std::env::var("HOSTNAME").ok(),
    )
}

#[tauri::command]
fn descubrir_servidores_lan(port: Option<u16>) -> Vec<ServidorLan> {
    let target_port = port.unwrap_or(DEFAULT_DISCOVERY_PORT);
    let Ok(socket) = UdpSocket::bind("0.0.0.0:0") else {
        return Vec::new();
    };
    if socket.set_broadcast(true).is_err() {
        return Vec::new();
    }
    if socket
        .set_read_timeout(Some(Duration::from_millis(250)))
        .is_err()
    {
        return Vec::new();
    }

    let _ = socket.send_to(DISCOVERY_MAGIC, format!("255.255.255.255:{target_port}"));
    let _ = socket.send_to(DISCOVERY_MAGIC, format!("127.0.0.1:{target_port}"));

    let deadline = Instant::now() + Duration::from_millis(850);
    let mut seen = HashSet::new();
    let mut found = Vec::new();
    let mut buf = [0_u8; 512];

    while Instant::now() < deadline {
        match socket.recv_from(&mut buf) {
            Ok((len, peer)) => {
                if let Ok(parsed) = serde_json::from_slice::<DiscoveryResponse>(&buf[..len])
                    && parsed.service == "pedemonte-server"
                {
                    let ip = peer.ip().to_string();
                    let url = format!("http://{ip}:{}", parsed.http_port);
                    if seen.insert(url.clone()) {
                        found.push(ServidorLan {
                            hostname: parsed.hostname,
                            ip,
                            url,
                            app_version: parsed.app_version,
                            schema_version: parsed.schema_version,
                        });
                    }
                }
            }
            Err(_) => {
                // Timeout corto de lectura para salir apenas vence el plazo total.
                continue;
            }
        }
    }

    found
}

fn resolve_hostname(computer_name: Option<String>, hostname: Option<String>) -> String {
    computer_name
        .or(hostname)
        .map(|v| v.trim().to_owned())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "equipo-desconocido".to_owned())
}

#[tauri::command]
fn seleccionar_carpeta(inicial: Option<String>) -> Option<String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        use std::process::Command;

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let initial_path = inicial
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("")
            .replace('\'', "''");

        let script = format!(
            "Add-Type -AssemblyName System.Windows.Forms; \
             $d = New-Object System.Windows.Forms.FolderBrowserDialog; \
             $d.Description = 'Seleccioná la carpeta de backups'; \
             $d.ShowNewFolderButton = $true; \
             if ('{initial_path}' -ne '' -and (Test-Path '{initial_path}')) {{ $d.SelectedPath = '{initial_path}' }}; \
             if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{ Write-Output $d.SelectedPath }}"
        );

        let output = Command::new("powershell.exe")
            .args(["-NoProfile", "-STA", "-Command", &script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .ok()?;
        if !output.status.success() {
            return None;
        }
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_owned();
        if selected.is_empty() {
            None
        } else {
            Some(selected)
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = inicial;
        None
    }
}

fn validar_url_whatsapp(url: &str) -> Result<&str, String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://wa.me/") {
        return Err("Solo se permite abrir enlaces de WhatsApp (https://wa.me/).".to_owned());
    }
    if trimmed.chars().any(char::is_control) {
        return Err("El enlace de WhatsApp contiene caracteres no permitidos.".to_owned());
    }
    if trimmed.len() > 4096 {
        return Err("El enlace de WhatsApp supera la longitud máxima permitida.".to_owned());
    }
    Ok(trimmed)
}

#[tauri::command]
fn abrir_url_externa(url: String) -> Result<(), String> {
    let trimmed = validar_url_whatsapp(&url)?;
    #[cfg(target_os = "windows")]
    {
        #[link(name = "shell32")]
        unsafe extern "system" {
            fn ShellExecuteW(
                hwnd: *mut std::ffi::c_void,
                lp_operation: *const u16,
                lp_file: *const u16,
                lp_parameters: *const u16,
                lp_directory: *const u16,
                n_show_cmd: i32,
            ) -> isize;
        }

        const SW_SHOWNORMAL: i32 = 1;
        let op: Vec<u16> = "open".encode_utf16().chain(std::iter::once(0)).collect();
        let target: Vec<u16> = trimmed.encode_utf16().chain(std::iter::once(0)).collect();

        // Se invoca ShellExecuteW en lugar de explorer.exe porque explorer cae en Documentos con URLs wa.me largas o con query string.
        let code = unsafe {
            ShellExecuteW(
                std::ptr::null_mut(),
                op.as_ptr(),
                target.as_ptr(),
                std::ptr::null(),
                std::ptr::null(),
                SW_SHOWNORMAL,
            )
        };
        if code <= 32 {
            return Err(format!(
                "No se pudo abrir WhatsApp (código Windows {code})."
            ));
        }
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = trimmed;
        Err("Apertura externa no soportada en este sistema operativo.".to_owned())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            obtener_equipo,
            descubrir_servidores_lan,
            seleccionar_carpeta,
            abrir_url_externa
        ])
        .run(tauri::generate_context!());

    if let Err(err) = result {
        eprintln!("Error al iniciar la aplicación: {err}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::{resolve_hostname, validar_url_whatsapp};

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

    #[test]
    fn valida_enlaces_whatsapp_permitidos_y_rechaza_invalidos() {
        assert_eq!(
            validar_url_whatsapp("  https://wa.me/5493412715034?text=Hola%20mundo  "),
            Ok("https://wa.me/5493412715034?text=Hola%20mundo")
        );
        assert!(validar_url_whatsapp("http://wa.me/5493412715034").is_err());
        assert!(validar_url_whatsapp("file:///C:/Windows/System32").is_err());
        assert!(validar_url_whatsapp(r"C:\Users\cliente").is_err());
        assert!(validar_url_whatsapp("https://wa.me/5493412715034?text=a\0b").is_err());
        assert!(validar_url_whatsapp("https://wa.me/5493412715034?text=a\nb").is_err());
        let demasiado_larga = format!("https://wa.me/5493412715034?text={}", "a".repeat(4100));
        assert!(validar_url_whatsapp(&demasiado_larga).is_err());
    }
}
