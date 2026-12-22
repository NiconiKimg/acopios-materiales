# Versionado, Releases y Flujo de Trabajo en GitHub

Estándar propuesto para gestionar versiones, ramas, commits, integración continua y publicación de releases del sistema de **Pedemonte Materiales**, adaptado a un **único desarrollador** ([DEC-021](../01-business/decisions-and-open-issues.md#dec-021---estrategia-de-versionado-y-flujo-de-trabajo-en-github)).

## Índice

- [Versionado Semántico (`SemVer 2.0.0`)](#versionado-semántico-semver-200)
- [Cuándo pasar de versión](#cuándo-pasar-de-versión)
- [Compatibilidad entre cliente, servidor y base de datos](#compatibilidad-entre-cliente-servidor-y-base-de-datos)
- [Flujo de ramas en GitHub (GitHub Flow para 1 desarrollador)](#flujo-de-ramas-en-github-github-flow-para-1-desarrollador)
- [Convención de commits (Conventional Commits)](#convención-de-commits-conventional-commits)
- [Diseño de flujos CI/CD](#diseño-de-flujos-cicd)
- [Referencias](#referencias)

---

## Versionado Semántico (`SemVer 2.0.0`)

El proyecto adopta el formato **`MAJOR.MINOR.PATCH`** (por ejemplo `1.2.3`), con etiqueta Git prefijada con `v` (`v1.2.3`):

- **`MAJOR`:** cambios incompatibles en el contrato cliente-servidor, migraciones mayores que exigen actualizar PC Principal y clientes juntos, o cambios disruptivos en formatos de respaldo.
- **`MINOR`:** nuevas funcionalidades compatibles hacia atrás (incluyendo migraciones aditivas de base de datos, nuevas pantallas o nuevos reportes).
- **`PATCH`:** correcciones de errores, ajustes visuales menores, mejoras de rendimiento o cambios internos que no alteran el contrato externo.
- **Pre-releases:** sufijo `-rc.1`, `-rc.2` (por ejemplo `1.1.0-rc.1`) para probar una versión candidata antes de publicarla para los puestos productivos.

Al subir `MAJOR`, se reinician `MINOR` y `PATCH` a `0`. Al subir `MINOR`, se reinicia `PATCH` a `0`.

---

## Cuándo pasar de versión

| Etapa / Situación | Regla de paso | Ejemplo |
| :--- | :--- | :--- |
| **Desarrollo inicial (previo a producción)** | Serie `0.y.z`. Subir `y` al completar un hito funcional verificable y `z` en correcciones durante pruebas. | `0.1.0` -> `0.2.0` -> `0.2.1` |
| **Primera salida estable en las 3 PCs** | Publicar `1.0.0` cuando el alcance inicial esté verificado, probado con datos reales y operando en red local. | `0.9.x` -> `1.0.0` |
| **Corrección de error en producción** | Subir `PATCH`. Debe incluir una prueba automatizada que reproduzca y verifique la corrección. | `1.0.0` -> `1.0.1` |
| **Nueva funcionalidad compatible** | Subir `MINOR`. Ejemplo: nueva lista de precios múltiple en el futuro o nuevo comprobante PDF. | `1.0.1` -> `1.1.0` |
| **Cambio incompatible cliente-servidor o de esquema mayor** | Subir `MAJOR`. Exige actualizar primero la PC Principal y luego las PCs cliente. | `1.3.2` -> `2.0.0` |

> **Versión única del producto:** La aplicación y el servicio local comparten el mismo número de versión `vX.Y.Z` en cada release.

---

## Compatibilidad entre cliente, servidor y base de datos

El servicio local expone en su endpoint de estado (`/health` o `/version`) tres valores explícitos:

1. `app_version`: versión del servicio (ej. `1.2.0`).
2. `min_client_version`: versión mínima de cliente permitida para operar contra ese servidor (ej. `1.2.0` o `1.0.0`).
3. `schema_version`: última migración de base de datos aplicada.

Al iniciar, cada puesto cliente verifica estos valores:

- Si `client_version < min_client_version`, el cliente bloquea escrituras para proteger la integridad de los datos y guía al operador a actualizarse (ver [updates.md](../09-operations/updates.md)).
- Si `client_version` es compatible pero existe una versión más nueva, permite operar normalmente y muestra un aviso discreto para actualizar.

---

## Flujo de ramas en GitHub (GitHub Flow para 1 desarrollador)

Al trabajar una sola persona, conviene un **GitHub Flow liviano** que mantenga `main` siempre estable sin burocracia de revisores externos:

```mermaid
flowchart LR
    M1["main (estable)"] --> F1["feat/importacion-excel"]
    F1 --> PR1["PR + ci.yml en verde"]
    PR1 --> M2["main (Squash & Merge)"]
    M2 --> TAG["Tag v1.1.0 -> release.yml"]
    M2 --> FIX["fix/calculo-fifo"]
    FIX --> PR2["PR + ci.yml en verde"]
    PR2 --> M3["main"]
```

### Reglas prácticas

1. **`main` siempre compilable y en verde:** para cambios de código, trabajar en una rama corta y mergear por Pull Request una vez que pase CI. Para cambios puramente menores de documentación se puede usar rama `docs/` o PR rápido.
2. **Sin requerir un segundo revisor:** no bloquear merges pidiendo aprobaciones de terceros.
3. **Nomenclatura de ramas:** `<tipo>/<descripcion-corta-en-kebab-case>`:
   - `feat/<tema>`: nueva funcionalidad (ej. `feat/consumo-fifo-aportes`).
   - `fix/<tema>`: corrección de error (ej. `fix/redondeo-precio-iva`).
   - `docs/<tema>`: documentación en `docs/`.
   - `refactor/<tema>`: refactorización sin cambio de comportamiento.
   - `chore/<tema>`: configuración, CI, dependencias o empaquetado.
4. **Estrategia de integración:** **Squash and Merge** para mantener en `main` un historial lineal donde cada commit representa una unidad clara y fácil de revertir. Eliminar la rama automáticamente tras el merge.

---

## Convención de commits (Conventional Commits)

```text
<tipo>(<alcance opcional>): <descripción breve en imperativo y minúscula>
```

| Tipo | Cuándo usarlo | Impacto en SemVer |
| :--- | :--- | :---: |
| `feat` | Nueva funcionalidad visible para el negocio o usuario | `MINOR` |
| `fix` | Corrección de un defecto | `PATCH` |
| `docs` | Cambios exclusivamente en documentación | Sin cambio |
| `refactor` | Reorganización interna de código sin cambiar comportamiento | Sin cambio / `PATCH` |
| `test` | Alta o mejora de pruebas automatizadas | Sin cambio |
| `chore` | Configuración, mantenimiento, tareas auxiliares | Sin cambio |
| `build` / `ci` | Empaquetado, instaladores o workflows de GitHub Actions | Sin cambio |

Para cambios incompatibles (`MAJOR`), agregar `!` después del tipo/alcance (por ejemplo `feat(api)!: cambiar formato de respuesta de saldos`) e incluir `BREAKING CHANGE:` en el cuerpo.

---

## Diseño de flujos CI/CD

Repositorio público configurado en GitHub para releases automáticas: `https://github.com/NiconiKimg/acopios-materiales`.

Cuando comience la implementación se crearán dos workflows dentro de `.github/workflows/`:

### 1. `ci.yml` - Validación continua
- **Disparador:** `pull_request` hacia `main` y `push` a `main`.
- **Jobs previstos:**
  - **Checks de Rust:** `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test` y `cargo doc --no-deps`.
  - **Checks de Frontend:** instalación limpia, verificación de tipos TypeScript, linter, pruebas unitarias y build.
- **Resultado:** garantiza que ningún cambio se integre en `main` si rompe compilación, estilo o pruebas de negocio (especialmente cálculos FIFO, saldos e importación Excel).

### 2. `release.yml` - Publicación de versión Windows
- **Disparador:** `push` de tag anotado con patrón `v*` (por ejemplo `v1.0.0`, `v1.1.0`).
- **Runner:** `windows-latest`.
- **Pasos previstos:**
  1. Checkout del código y verificación de que el tag coincida con la versión en manifiestos (`Cargo.toml` / `tauri.conf.json`).
  2. Ejecución rápida de pruebas críticas antes de empaquetar.
  3. Compilación de la aplicación única en modo release para Windows x64 (instalador NSIS `.exe`).
  4. Firma criptográfica con `minisign` usando `TAURI_SIGNING_PRIVATE_KEY`.
  5. Generación de `latest.json` y `.sig`.
  6. Publicación automática del **GitHub Release** con las notas generadas y los artefactos listos para que los puestos consulten la actualización.

*(Opcional en una segunda etapa: un tercer workflow `docs-check.yml` que valide enlaces relativos Markdown cuando se modifique `docs/`).*

---

## Referencias

| Fuente | Enlace | Fecha de consulta | Aplicabilidad |
| :--- | :--- | :---: | :--- |
| Semantic Versioning 2.0.0 | https://semver.org/ | 2026-12-21 | Reglas de `MAJOR.MINOR.PATCH` y pre-releases |
| Conventional Commits 1.0.0 | https://www.conventionalcommits.org/ | 2026-12-21 | Mensajes estructurados y notas de release |
| GitHub Flow | https://docs.github.com/en/get-started/using-github/github-flow | 2026-12-21 | Flujo simple de ramas y Pull Requests |
| Tauri v2 Updater Plugin | https://v2.tauri.app/plugin/updater/ | 2026-12-21 | Firma `minisign`, `latest.json` y publicación con `tauri-action` |
