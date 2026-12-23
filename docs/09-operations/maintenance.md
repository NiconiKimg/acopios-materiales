# Mantenimiento Operativo

Guía breve de mantenimiento cotidiano para las **3 computadoras Windows** de Pedemonte Materiales.

## Índice

- [Rutina recomendada](#rutina-recomendada)
- [Diagnóstico rápido si el servidor no responde](#diagnóstico-rápido-si-el-servidor-no-responde)
- [Gestión y limpieza de backups](#gestión-y-limpieza-de-backups)
- [Lista de verificación previa a cada release](#lista-de-verificación-previa-a-cada-release)

---

## Rutina recomendada

| Frecuencia | Tarea | Responsable |
| :--- | :--- | :--- |
| **Diaria (automática)** | `pedemonte-server` genera backup verificado (`VACUUM INTO`, `SHA-256`, `PRAGMA integrity_check` y `PRAGMA foreign_key_check`) y rota los últimos 14 diarios. | Servicio central |
| **Semanal / Mensual** | Revisar en **Configuración > Backups** que no exista alerta de respaldo vencido y exportar una copia verificada a un pendrive o disco externo guardado fuera del equipo principal. | Operador |
| **Mensual** | Verificar desde **Configuración > Conexión y actualizaciones** si existe una nueva versión disponible. | Operador |
| **Semestral** | Realizar un simulacro de restauración en una base de prueba o verificar que el archivo exportado más reciente esté legible. | Responsable técnico |

---

## Diagnóstico rápido si el servidor no responde

1. En la **PC Principal**, abrir PowerShell como Administrador y verificar el estado de la tarea programada:
   ```powershell
   Get-ScheduledTask -TaskName "PedemonteMaterialesServer"
   ```
2. Probar la respuesta local del servicio:
   ```powershell
   Invoke-RestMethod -Uri "http://127.0.0.1:3030/health"
   ```
3. Si está detenida, iniciarla manualmente:
   ```powershell
   Start-ScheduledTask -TaskName "PedemonteMaterialesServer"
   ```
4. Si la PC Principal responde localmente pero PC 2 o PC 3 no la alcanzan:
   - Confirmar que la red de Windows esté configurada como **Red privada** en las 3 computadoras.
   - Revisar que la IP local de la PC Principal no haya cambiado (usar reserva DHCP en el router o el botón **Buscar servidor en red local** en **Configuración > Conexión y actualizaciones**).
   - Confirmar que existan las reglas de Firewall para TCP `3030` y UDP `3031` en perfil Privado.

---

## Gestión y limpieza de backups

- La rotación automática conserva los **últimos 14 backups diarios** y protege los backups especiales (`PRE_UPDATE`, `PRE_RESTORE` y `MANUAL`).
- Cuando sea necesario liberar espacio, usar las casillas de selección en **Configuración > Backups** y confirmar con **Eliminar seleccionados**. El servidor siempre conserva al menos **1 backup válido (`OK`)**.
- Al restaurar un respaldo anterior se conserva el historial completo de `registros_backup`, incluyendo la copia de emergencia `PRE_RESTORE` tomada antes de sobrescribir la base activa.

---

## Lista de verificación previa a cada release

Antes de publicar una nueva etiqueta `vX.Y.Z`:

- [ ] Versión sincronizada en `Cargo.toml`, `apps/desktop/package.json` y `apps/desktop/src-tauri/tauri.conf.json`.
- [ ] Suite completa en verde: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test --workspace --lib --tests`, `cargo doc --workspace --no-deps`, Biome, `tsc --noEmit`, Vitest y `vite build`.
- [ ] `LISTA0112*.xlsx`, bases locales (`pedemonte.db*`), `backups/`, `updates/`, `*.sha256` y claves `*.key` fuera de Git.
- [ ] Compatibilidad de esquema verificada (si requiere versión mínima de cliente, actualizar `MIN_CLIENT_VERSION`).
- [ ] Artefactos de release generados: `pedemonte-server-windows-x64.zip`, instalador NSIS firmado (`.exe` + `.sig`) y `latest.json`.
- [ ] Probar instalación y actualización en al menos una PC Principal y una PC Cliente antes de habilitar el uso cotidiano.

---

## Documentos relacionados

- [Instalación en red local](./installation.md)
- [Estrategia de actualizaciones](./updates.md)
- [Backups y recuperación](./backups-and-recovery.md)
- [Versionado y flujo de Git](../07-technical-standards/versioning-and-git-workflow.md)
