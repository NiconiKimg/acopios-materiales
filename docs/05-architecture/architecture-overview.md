# Vista General de Arquitectura

Descripción de la arquitectura del sistema de **Pedemonte Materiales**, alineada con [ADR-001](./decisions/ADR-001-arquitectura-servidor-cliente-workspace.md) (`VALIDATED`), [ADR-002](./decisions/ADR-002-sqlite-wal-en-servidor-central.md) (`VALIDATED`) y [ADR-003](./decisions/ADR-003-stack-rust-tauri-v2.md) (`VALIDATED`).

## Índice

- [Contexto del sistema (C4 Nivel 1)](#contexto-del-sistema-c4-nivel-1)
- [Contenedores y estructura del Cargo Workspace (C4 Nivel 2)](#contenedores-y-estructura-del-cargo-workspace-c4-nivel-2)
- [Separación de responsabilidades](#separación-de-responsabilidades)
- [Flujos de datos principales](#flujos-de-datos-principales)
- [Despliegue en red local](#despliegue-en-red-local)
- [Documentos relacionados](#documentos-relacionados)

---

## Contexto del sistema (C4 Nivel 1)

```mermaid
flowchart LR
    OP["Operador (3 PCs Windows)"] --> SYS["Sistema Pedemonte Materiales"]
    SYS --> PDF["Comprobantes PDF e Impresión"]
    SYS --> WA["WhatsApp (mensaje prearmado + adjunto manual)"]
    XLS["Lista de precios Excel"] --> SYS
    SYS --> BKP["Carpeta local de Backups"]
    GH["GitHub Releases público"] -. actualizaciones firmadas .-> SYS
```

---

## Contenedores y estructura del Cargo Workspace (C4 Nivel 2)

```mermaid
flowchart TB
    subgraph WS["Cargo Workspace (misma versión vX.Y.Z)"]
        UI["apps/desktop (Tauri v2 + React/TS)"]
        SRV["crates/server (pedemonte-server: Axum HTTP/JSON)"]
        DOM["crates/domain (entidades, FIFO, saldos, validaciones)"]
    end
    DB[("SQLite WAL / PostgreSQL")]
    FS["Archivos Excel, PDF y Backups"]

    UI -->|HTTP/JSON LAN| SRV
    SRV --> DOM
    UI --> DOM
    SRV --> DB
    SRV --> FS
    UI --> FS
```

### Organización modular propuesta

```text
acopios-materiales/
├── Cargo.toml                  # Workspace raíz
├── crates/
│   ├── domain/                 # Entidades, tipos exactos (centavos/milésimas), cálculos FIFO y saldos
│   └── server/                 # API HTTP/JSON (Axum), persistencia (sqlx), migraciones y scheduler de backups
├── apps/
│   └── desktop/                # App cliente Tauri v2 + frontend React/TypeScript/Tailwind
│       ├── src/                # Vistas minimalistas orientadas a tareas
│       └── src-tauri/          # Comandos nativos mínimos (diálogos, PDF, WhatsApp, updater)
└── docs/                       # Documentación integral
```

---

## Separación de responsabilidades

| Módulo | Responsabilidad concreta |
| :--- | :--- |
| **`crates/domain`** | Modelos de dominio, dinero y cantidades exactas, reglas de cálculo FIFO y saldos, validaciones reutilizables y contratos DTO. **Sin dependencias de red ni UI** (testeable con pruebas unitarias rápidas). |
| **`crates/server`** | Servicio HTTP/JSON local (`pedemonte-server`), transacciones ACID, consultas SQL parametrizadas con paginación/índices, parser/exportador Excel, generación/validación de backups diarios, restauración segura y endpoint `/version` + `/health`. |
| **`apps/desktop` (Frontend)** | Presentación en modo claro, navegación predecible, formularios simples, vista previa de importación Excel, estados visuales y renderizado/apertura de PDF y enlaces WhatsApp. **No duplica cálculos de saldo ni reglas de negocio.** |
| **`apps/desktop` (Tauri Rust)** | Integración mínima con Windows: diálogos de archivo, apertura de PDFs/WhatsApp, verificación de firma `minisign` y `tauri-plugin-updater`. |

---

## Flujos de datos principales

1. **Registro de acopio con pago opcional (`CUU-007`):** Cliente envía payload -> `pedemonte-server` abre transacción `IMMEDIATE` -> inserta `acopios`, opcionalmente `pagos_aportes`, `imputaciones_aportes`, actualiza `productos`/`historial_precios` si se confirmó, registra `movimientos` -> `COMMIT` -> responde con saldos recalculados.
2. **Entrega contra acopio y excedente (`CUU-009`):** Cliente envía ítems y datos del retirador -> `pedemonte-server` abre transacción -> descuenta lotes en `acopios`, inserta `entregas` + `detalles_entrega`, envía excedentes/sin acopio a `entregas_directas`, actualiza `movimientos` -> `COMMIT`.
3. **Importación de lista Excel (`CUU-022`):** Cliente sube el archivo -> `pedemonte-server` analiza `LISTA0112.xlsx` en memoria (decimal exacto, `trim`, categorías desde filas separadoras) y devuelve vista previa con `NUEVO`, `MODIFICADO`, `SIN_CAMBIOS`, `AUSENTE`, `DUPLICADO`, `ERROR` -> al confirmar el operador con colisiones resueltas, aplica todo en una única transacción.

---

## Despliegue en red local

- **PC Principal (Windows 10/11):** ejecuta `pedemonte-server` como Servicio de Windows (inicio y reinicio automático, firewall perfil Privado) y la app cliente apuntando a `127.0.0.1`.
- **PC 2 y PC 3 (Windows 10/11):** ejecutan únicamente la app cliente Tauri apuntando a la IP fija/nombre de la PC Principal.
- **Sin Internet diario:** toda la operación local funciona de forma autónoma; Internet se usa solo para consultar GitHub Releases (o mediante distribución LAN desde la PC Principal según [updates.md](../09-operations/updates.md)).

---

## Documentos relacionados

- [ADR-001 - Arquitectura servidor y cliente en Cargo Workspace](./decisions/ADR-001-arquitectura-servidor-cliente-workspace.md)
- [ADR-002 - SQLite WAL en servidor central frente a PostgreSQL](./decisions/ADR-002-sqlite-wal-en-servidor-central.md)
- [ADR-003 - Stack Rust y Tauri v2](./decisions/ADR-003-stack-rust-tauri-v2.md)
- [Estrategia de instalación](../09-operations/installation.md)
- [Estrategia de actualizaciones](../09-operations/updates.md)
