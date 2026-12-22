# ADR-001 - Arquitectura servidor y cliente desde un mismo Cargo Workspace

- **Estado:** `VALIDATED`

## Contexto

Pedemonte Materiales operará inicialmente con **3 computadoras Windows en red local** (sin requerir Internet) trabajando sobre una única base de datos centralizada ([DEC-001](../../01-business/decisions-and-open-issues.md#dec-001---operación-en-red-local-con-tres-equipos-windows), [DEC-002](../../01-business/decisions-and-open-issues.md#dec-002---servicio-central-y-base-de-datos-centralizada)).

El responsable consultó si realmente es complejo construir dos artefactos (servidor y cliente) y si separarlos mejora el tamaño de instalación y la efectividad operativa frente a empaquetar una única aplicación con dos modos.

## Problema

¿Conviene mantener **dos artefactos separados** (`servidor` y `cliente`) compilados juntos en un mismo repositorio y release, o **una única aplicación** con dos modos de operación?

## Alternativas analizadas

### Alternativa 1 - Archivo SQLite compartido por carpeta de red (SMB/UNC)
- Las 3 PCs abren el mismo archivo `.db` desde una carpeta compartida de Windows.
- **Evaluación:** La documentación oficial de SQLite desaconseja el acceso concurrente sobre carpetas de red SMB/CIFS debido a bloqueos poco confiables y alto riesgo de corrupción de datos. No cumple [DEC-002](../../01-business/decisions-and-open-issues.md#dec-002---servicio-central-y-base-de-datos-centralizada).

### Alternativa 2 - Una única aplicación instalable con dos modos (`--server` + UI)
- Un solo instalador `.exe` incluye la interfaz Tauri y el servicio HTTP/JSON en Rust.
- **Ventajas:** Un único archivo para descargar.
- **Desventajas:** Mayor complejidad de ciclo de vida en Windows (registrar el mismo binario de GUI como servicio en segundo plano, coordinar reinicios durante auto-actualizaciones y mezclar configuración de servicio con configuración de cliente).

### Alternativa 3 - Cargo Workspace en Rust con binario `server` y app `cliente` en la misma release (Propuesta)
- **Un mismo repositorio y un mismo Cargo Workspace** con crates compartidos:
  - `crates/domain`: entidades, reglas de negocio, cálculos FIFO y saldos (compartido y testeable sin red ni UI).
  - `crates/server` (`pedemonte-server.exe`): servicio HTTP/JSON sin interfaz gráfica, único dueño de la base de datos y de los backups diarios. Se ejecuta como Servicio de Windows en la PC Principal.
  - `apps/desktop` (`Pedemonte Materiales Setup.exe`, Tauri v2): aplicación de escritorio cliente liviana, idéntica en las 3 PCs (en la PC Principal apunta a `127.0.0.1`; en PC 2 y PC 3 apunta a la IP/nombre de la PC Principal).
- **Empaquetado en la misma release:** GitHub Actions compila y publica **ambos** artefactos en el mismo tag `vX.Y.Z`.
- **Ventajas:**
  - **Más simple de programar y probar:** la lógica de servicio no se mezcla con el ciclo de vida de ventanas Tauri ni con instaladores duales.
  - **Mejor efectividad operativa:** las PCs cliente pueden trabajar incluso con la ventana cerrada en la PC Principal porque `pedemonte-server` corre independientemente como Servicio de Windows.
  - **Menor tamaño en clientes:** PC 2 y PC 3 no cargan dependencias de SQLite, migraciones ni lógica de servidor; el cliente es únicamente UI + cliente HTTP.
  - **Reutilización total:** los tipos de contrato y reglas compartidas viven en `crates/domain` (una sola fuente de verdad).
- **Desventajas:**
  - Al instalar la **PC Principal** se instalan dos archivos (el servicio y la app cliente), o un único instalador de servidor que incluye ambos.

## Decisión propuesta

Adoptar la **Alternativa 3 (Cargo Workspace: `pedemonte-server` + app cliente Tauri en la misma release)**.

```mermaid
flowchart LR
    subgraph WS["Mismo repositorio / Cargo Workspace (Release vX.Y.Z)"]
        D["crates/domain (reglas y tipos)"]
        S_SRC["crates/server (API + BD + backups)"]
        C_SRC["apps/desktop (Tauri UI)"]
        D --> S_SRC
        D --> C_SRC
    end

    subgraph PC1["PC 1 - Principal (Windows)"]
        UI1["App Cliente"] -->|127.0.0.1| SRV["pedemonte-server (Windows Service)"]
        SRV --> DB[("Base de datos + Backups")]
    end
    subgraph PC2["PC 2 - Cliente (Windows)"]
        UI2["App Cliente"]
    end
    subgraph PC3["PC 3 - Cliente (Windows)"]
        UI3["App Cliente"]
    end

    UI2 -->|HTTP/JSON LAN| SRV
    UI3 -->|HTTP/JSON LAN| SRV
```

## Consecuencias positivas

- Separación limpia entre persistencia/reglas de negocio e interfaz de escritorio.
- Clientes más livianos y actualizaciones independientes más simples de coordinar.
- Operación continua en PC 2 y PC 3 sin exigir tener abierta la aplicación en PC 1.
- Un solo repositorio, un solo número de versión y un único workflow `release.yml`.

## Consecuencias negativas

- Requiere configurar en `release.yml` la generación de dos artefactos (`pedemonte-server` y `pedemonte-app`) dentro del mismo GitHub Release.
- La primera instalación en la PC Principal requiere un paso adicional para registrar el servicio de Windows (automatizable con script/instalador).

## Referencias

- [DEC-002](../../01-business/decisions-and-open-issues.md#dec-002---servicio-central-y-base-de-datos-centralizada), [DEC-023](../../01-business/decisions-and-open-issues.md#dec-023---separación-de-servidor-y-cliente-en-un-mismo-cargo-workspace)
- SQLite Appropriate Uses / Network Filesystems: https://www.sqlite.org/whentouse.html (consultado 2026-12-21)
- [Cargo Workspaces (The Rust Book)](https://doc.rust-lang.org/book/ch14-03-cargo-workspaces.html) (consultado 2026-12-21)
- [installation.md](../../09-operations/installation.md)
