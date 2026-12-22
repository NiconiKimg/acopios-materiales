# Estándares Técnicos - Rust y Tauri v2

Guía práctica de implementación, convenciones, patrones aplicables, documentación de código y calidad para **Pedemonte Materiales**.

## Índice

- [Prácticas recomendadas en Rust](#prácticas-recomendadas-en-rust)
- [Prácticas recomendadas en Tauri v2](#prácticas-recomendadas-en-tauri-v2)
- [Evaluación de patrones](#evaluación-de-patrones)
- [Documentación del código y controles automáticos](#documentación-del-código-y-controles-automáticos)
- [Referencias oficiales](#referencias-oficiales)

---

## Prácticas recomendadas en Rust

1. **Cargo Workspace cohesionado:** mantener `crates/domain` (lógica pura sin I/O), `crates/server` (`pedemonte-server` con `axum` y `sqlx`) y `apps/desktop` (cliente Tauri v2), evitando crates innecesarios.
2. **Modelado de dominio con tipos exactos (newtypes):** representar dinero y cantidades mediante tipos específicos sobre `i64` (por ejemplo `Cents(i64)`, `MilliQty(i64)`, `Bps(u16)`) en lugar de `f64`, eliminando por compilación la mezcla accidental entre pesos, unidades y porcentajes (`RNF-002`).
3. **Manejo explícito de errores:** usar `thiserror` en `crates/domain` para errores de negocio tipados (ej. `DniDuplicado`, `MotivoRequerido`, `BackupCorrupto`) y mapearlos en `crates/server` a códigos HTTP coherentes y mensajes comprensibles en español. Evitar `unwrap()` y `expect()` en rutas de producción.
4. **Ownership y borrowing simples:** preferir `&str` y referencias en lectura y clonar solo donde simplifique la claridad sin afectar rendimiento. No introducir lifetimes complejos si no resuelven un problema medible.
5. **Transacciones y consultas parametrizadas (`sqlx`):** toda consulta usa parámetros vinculados (cero concatenación de strings). Toda operación compuesta corre dentro de `let mut tx = pool.begin().await?` (transacción `IMMEDIATE` en escrituras críticas SQLite) con rollback automático al salir por error.
6. **Validación en backend:** validar obligatorios, rangos positivos, unicidad y motivos obligatorios dentro de `crates/domain`/`crates/server`, independientemente de que la UI también valide.
7. **Dependencias mínimas:** revisar mantenimiento y necesidad antes de sumar cada crate al `Cargo.toml`.

---

## Prácticas recomendadas en Tauri v2

1. **Separación clara UI <-> servidor:** las operaciones de negocio y datos viajan por HTTP/JSON hacia `pedemonte-server`; los comandos nativos Tauri (`#[tauri::command]`) se reservan solo para capacidades del SO (diálogo de archivo, guardar/abrir PDF, abrir enlace de WhatsApp, obtener hostname de la PC y comprobar actualizaciones).
2. **Seguridad y permisos mínimos:** configurar `Content-Security-Policy` restrictiva (sin scripts remotos) y declarar explícitamente únicamente las *capabilities* necesarias en `src-tauri/capabilities/`.
3. **Archivos temporales ordenados:** escribir los PDFs exportados en la carpeta temporal del sistema o en la ubicación elegida por el usuario y ofrecer abrirlos o mostrarlos en el Explorador para adjuntar manualmente a WhatsApp.
4. **Instalador Windows consistente:** empaquetar siempre en formato **NSIS x64 (`.exe`)** con `createUpdaterArtifacts: true` y firma obligatoria `minisign` (`tauri-plugin-updater` + `tauri-plugin-process`).
5. **Resiliencia sin Internet:** configurar timeout corto en el actualizador y en el cliente HTTP hacia `pedemonte-server` mostrando mensajes claros de reconexión ante corte de red local.

---

## Evaluación de patrones

| Categoría | Decisión | Justificación |
| :--- | :--- | :--- |
| **Aplicar** | Aritmética entera escalada (`Cents`, `MilliQty`) | Elimina errores de punto flotante binario y desvíos en IVA/FIFO. |
| **Aplicar** | Transacciones explícitas en capa de casos de uso del servidor | Garantiza atomicidad (`RN-002`) sin riesgo de estados parciales. |
| **Aplicar** | Consultas SQL parametrizadas con índices y paginación en BD | Cumple rendimiento y seguridad (`RNF-004`, `RNF-019`). |
| **Aplicar (puntual)** | Funciones puras de cálculo en `crates/domain` (FIFO, saldos, parser) | Facilita pruebas unitarias rápidas sin levantar servidor ni BD. |
| **Opcional** | Trait `Repository` solo si se necesita simular almacenamiento en tests | Evitar si las pruebas de integración con SQLite en memoria (`:memory:`) resultan más simples y reales. |
| **Evitar** | ORMs pesados o generadores externos de binarios | Agregan complejidad de empaquetado en Windows sin beneficio para este esquema de 14 tablas. |
| **Evitar** | Capas vacías o DTOs redundantes sin transformación real | Aumentan código repetido y dificultan el mantenimiento. |
| **Evitar** | Reglas de cálculo duplicadas en TypeScript | Rompen la única fuente de verdad (`RN-002`). |

---

## Documentación del código y controles automáticos

Priorizar nombres claros y funciones breves sobre comentarios excesivos. Documentar con **`rustdoc`** (`///`) únicamente:

- APIs públicas de `crates/domain` y endpoints de `crates/server`.
- Reglas de negocio no evidentes (como el consumo FIFO por tramos y la separación entre saldo de acopios y entregas directas).
- Comentarios puntuales (`//`) que expliquen el *por qué* de una decisión técnica no obvia.

Controles automáticos integrados en `ci.yml` ([versioning-and-git-workflow.md](./versioning-and-git-workflow.md)):

- `cargo fmt --check` (formato uniforme).
- `cargo clippy --all-targets -- -D warnings` (prevención de errores y modismos no idiomáticos).
- `cargo test` (pruebas unitarias y de integración).
- `cargo doc --no-deps` (verificar que la documentación de APIs compila sin enlaces rotos).

---

## Referencias oficiales

| Fuente | Enlace | Fecha de consulta | Aplicabilidad |
| :--- | :--- | :---: | :--- |
| The Rust Book | https://doc.rust-lang.org/book/ | 2026-12-21 | Ownership, Cargo Workspaces, manejo de errores y testing |
| Rust API Guidelines | https://rust-lang.github.io/api-guidelines/ | 2026-12-21 | Diseño idiomático de APIs y newtypes |
| Clippy | https://doc.rust-lang.org/clippy/ | 2026-12-21 | Análisis estático en CI |
| Rustdoc | https://doc.rust-lang.org/rustdoc/ | 2026-12-21 | Documentación de APIs públicas de `crates/domain` |
| Tauri v2 Documentation | https://v2.tauri.app/ | 2026-12-21 | Seguridad, capabilities, NSIS y `plugin-updater` |
| OWASP | https://owasp.org/ | 2026-12-21 | Consultas parametrizadas, validación de entrada y CSP |
| Nielsen Norman Group | https://www.nngroup.com/articles/ | 2026-12-21 | Principios de usabilidad y prevención de errores |
| SQLite WAL | https://www.sqlite.org/wal.html | 2026-12-21 | Concurrencia y modo WAL detrás del servicio central |
