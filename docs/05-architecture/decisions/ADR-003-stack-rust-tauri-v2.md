# ADR-003 - Stack tecnológico Rust (`axum` + `sqlx`) y Tauri v2

- **Estado:** `VALIDATED`

## Contexto

El sistema debe reemplazar una aplicación previa en Electron + Prisma + SQLite (~95 MB de instalador, sin transacciones globales y monopuesto) por una solución rápida, confiable, segura en memoria, liviana y sencilla de instalar y actualizar en Windows 10/11 ([DEC-013](../../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo)).

## Problema

¿Qué conjunto tecnológico proporciona el mejor balance entre confiabilidad de datos, rendimiento, facilidad de empaquetado/actualización en Windows y mantenibilidad a largo plazo?

## Alternativas analizadas

### Alternativa 1 - Rust (`axum` + `sqlx`) + Tauri v2 (React/TS + Tailwind)
- **Ventajas:**
  - **Rust** en dominio y servidor aporta tipado estricto, ausencia de `null`/excepciones no controladas, seguridad de memoria, excelente rendimiento y compilación a un único binario nativo Windows sin runtime externo.
  - **`axum` + `tokio`** proveen un servidor HTTP/JSON estable, minimalista y muy rápido para red local.
  - **`sqlx`** permite consultas SQL parametrizadas puras (sin ORM pesado ni binarios externos como Prisma), migraciones embebidas y transacciones explícitas.
  - **Tauri v2** aprovecha WebView2 (nativo en Windows 10/11), produce instaladores NSIS muy livianos (pocos MB en lugar de ~95 MB), incluye permisos/capabilities granulares y trae soporte oficial para auto-actualización firmada (`tauri-plugin-updater` + `minisign`).
  - **React + TypeScript + Tailwind** en la UI permiten construir pantallas minimalistas limpias con curva de aprendizaje muy baja.
- **Desventajas:**
  - Compilación inicial de Rust más lenta y curva de aprendizaje mayor en ownership/lifetimes respecto a Node.js.

### Alternativa 2 - Mantener Electron + Node.js + TypeScript
- **Ventajas:** Un solo lenguaje en frontend y backend.
- **Desventajas:** Instaladores mucho más pesados (Chromium embebido), mayor consumo de memoria y complejidad de empaquetado nativo en Windows con librerías de BD.

## Decisión propuesta

Adoptar **Alternativa 1: Rust (`axum` + `sqlx`) + Tauri v2 (React + TypeScript + Tailwind)**.

## Consecuencias positivas

- Instaladores livianos y arranque rápido (`RNF-015`).
- Transacciones ACID y precisión decimal exacta garantizadas en Rust (`RNF-001`, `RNF-002`).
- Auto-actualizaciones firmadas criptográficamente integradas (`RNF-009`, `RNF-020`).
- Reglas de negocio compartidas en `crates/domain` con pruebas rápidas (`cargo test`).

## Consecuencias negativas

- Requiere toolchain Rust + Node.js en desarrollo y en CI (`windows-latest`).
- Las dependencias deben mantenerse acotadas y auditadas para evitar tiempos de compilación excesivos.

## Referencias

- The Rust Book: https://doc.rust-lang.org/book/ (consultado 2026-12-21)
- Tauri v2 Documentation: https://v2.tauri.app/ (consultado 2026-12-21)
- [DEC-013](../../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo), [ADR-001](./ADR-001-arquitectura-servidor-cliente-workspace.md)
