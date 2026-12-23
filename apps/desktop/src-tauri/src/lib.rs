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

#[tauri::command]
fn abrir_url_externa(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("https://wa.me/") {
        return Err("Solo se permite abrir enlaces de WhatsApp (https://wa.me/).".to_owned());
    }
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        Command::new("explorer.exe")
            .arg(trimmed)
            .spawn()
            .map_err(|err| format!("No se pudo abrir WhatsApp: {err}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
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
