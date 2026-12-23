use std::net::SocketAddr;

use serde::{Deserialize, Serialize};
use tokio::net::UdpSocket;
use tracing::{info, warn};

pub const DEFAULT_DISCOVERY_PORT: u16 = 3031;
pub const DISCOVERY_MAGIC: &[u8] = b"PEDEMONTE_DISCOVER";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LanDiscoveryInfo {
    pub service: String,
    pub hostname: String,
    pub http_port: u16,
    pub app_version: String,
    pub schema_version: String,
}

fn local_hostname() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .map(|v| v.trim().to_owned())
        .ok()
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| "pedemonte-server".to_owned())
}

/// Inicia un respondedor UDP en segundo plano para que las PCs cliente encuentren el servidor en LAN.
pub async fn iniciar_descubrimiento_lan(
    bind_ip: std::net::IpAddr,
    discovery_port: u16,
    http_port: u16,
    schema_version: String,
) -> tokio::io::Result<SocketAddr> {
    let socket = UdpSocket::bind(SocketAddr::new(bind_ip, discovery_port)).await?;
    let local_addr = socket.local_addr()?;
    let payload = LanDiscoveryInfo {
        service: "pedemonte-server".to_owned(),
        hostname: local_hostname(),
        http_port,
        app_version: crate::APP_VERSION.to_owned(),
        schema_version,
    };
    let encoded = serde_json::to_vec(&payload).unwrap_or_default();

    tokio::spawn(async move {
        let mut buf = [0_u8; 256];
        loop {
            match socket.recv_from(&mut buf).await {
                Ok((len, peer)) => {
                    let msg = buf[..len].trim_ascii();
                    if msg == DISCOVERY_MAGIC
                        && let Err(err) = socket.send_to(&encoded, peer).await
                    {
                        warn!("No se pudo responder descubrimiento LAN a {peer}: {err}");
                    }
                }
                Err(err) => {
                    warn!("Error en socket de descubrimiento LAN: {err}");
                    break;
                }
            }
        }
    });

    info!("Descubrimiento LAN UDP escuchando en {local_addr}");
    Ok(local_addr)
}
