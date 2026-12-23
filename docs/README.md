# Documentación del Sistema - Pedemonte Materiales

Índice maestro de la documentación funcional, de diseño, arquitectura, calidad y operación del sistema de gestión de **Pedemonte Materiales** (Granadero Baigorria, Santa Fe, Argentina).

## Índice

- [Propósito](#propósito)
- [Mapa de carpetas y documentos](#mapa-de-carpetas-y-documentos)
- [Nomenclatura de identificadores](#nomenclatura-de-identificadores)
- [Estados de decisiones y cuestiones](#estados-de-decisiones-y-cuestiones)
- [Convenciones documentales](#convenciones-documentales)
- [Fuentes de referencia](#fuentes-de-referencia)

---

## Propósito

Proveer una base documental clara, consistente y trazable para que el sistema pueda diseñarse, implementarse, probarse y mantenerse sin ambigüedades en sus reglas de negocio ni en sus decisiones arquitectónicas.

La documentación refleja únicamente las capacidades, características y decisiones que forman parte del sistema a construir, siguiendo un enfoque incremental y proporcional al tamaño real del proyecto.

---

## Mapa de carpetas y documentos

### Documentos disponibles

| Carpeta | Documento | Responsabilidad |
| :--- | :--- | :--- |
| `_templates/` | [decision-template.md](./_templates/decision-template.md) | Plantilla para decisiones y cuestiones (`DEC-XXX`) |
| `_templates/` | [business-rule-template.md](./_templates/business-rule-template.md) | Plantilla para reglas de negocio (`RN-XXX`) |
| `_templates/` | [use-case-template.md](./_templates/use-case-template.md) | Plantillas para `CUR`, `CRE` y `CUU` |
| `_templates/` | [crud-matrix-template.md](./_templates/crud-matrix-template.md) | Plantilla para matrices CRUD (dominio, lógico y físico) |
| `_templates/` | [requirement-template.md](./_templates/requirement-template.md) | Plantillas para requisitos `RF-XXX` y `RNF-XXX` |
| `_templates/` | [adr-template.md](./_templates/adr-template.md) | Plantilla para decisiones arquitectónicas (`ADR-XXX`) |
| `00-project/` | [vision.md](./00-project/vision.md) | Visión del proyecto (`VIS-001`), posicionamiento, antecedentes, objetivos y prioridades |
| `00-project/` | [scope.md](./00-project/scope.md) | Alcance funcional, procesos cubiertos y características operativas |
| `00-project/` | [project-principles.md](./00-project/project-principles.md) | Principios rectores y criterios para evitar complejidad innecesaria |
| `00-project/` | [glossary.md](./00-project/glossary.md) | Glosario de términos del dominio y convenciones de gestión |
| `01-business/` | [decisions-and-open-issues.md](./01-business/decisions-and-open-issues.md) | Registro unificado de decisiones validadas (`VALIDATED`) |
| `01-business/` | [business-processes.md](./01-business/business-processes.md) | Mapa de procesos principales (`P-01` a `P-08`) e inventario de funcionalidades |
| `01-business/` | [business-rules.md](./01-business/business-rules.md) | Catálogo de reglas de negocio (`RN-001` a `RN-018`) |
| `02-use-cases/` | [README.md](./02-use-cases/README.md) | Catálogo maestro: único `CUR-001`/`CRE-001` y lista de `CUU` |
| `02-use-cases/summaries/` | [CUR-001](./02-use-cases/summaries/CUR-001-gestionar-acopio-y-entrega-de-materiales.md) | Único caso de uso resumen (flujo principal del negocio) |
| `02-use-cases/structured/` | [CRE-001](./02-use-cases/structured/CRE-001-gestionar-acopio-y-entrega-de-materiales.md) | Único caso de uso resumen estructurado (derivado de `CUR-001`) |
| `02-use-cases/user/` | `CUU-001` a `CUU-027` (ver [catálogo](./02-use-cases/README.md)) | 27 casos de uso usuario completos |
| `02-use-cases/matrices/` | [Dominio](./02-use-cases/matrices/crud-domain-model.md), [Lógico](./02-use-cases/matrices/crud-logical-model.md), [Físico](./02-use-cases/matrices/crud-physical-model.md) | Tres matrices CRUD (`CUU-001` a `CUU-027`) con análisis de consistencia |
| `03-requirements/` | [functional-requirements.md](./03-requirements/functional-requirements.md), [non-functional-requirements.md](./03-requirements/non-functional-requirements.md) | Requisitos funcionales (`RF-001` a `RF-028`) y no funcionales (`RNF-001` a `RNF-020`) |
| `04-domain-and-data/` | [domain-model.md](./04-domain-and-data/domain-model.md), [logical-data-model.md](./04-domain-and-data/logical-data-model.md), [physical-data-model.md](./04-domain-and-data/physical-data-model.md), [data-integrity.md](./04-domain-and-data/data-integrity.md) | Modelos de dominio (con máquinas de estado), lógico, físico, FIFO e integridad |
| `05-architecture/` | [architecture-overview.md](./05-architecture/architecture-overview.md) | Diagramas C4, Cargo Workspace, flujos y despliegue |
| `05-architecture/decisions/` | [ADR-001](./05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md), [ADR-002](./05-architecture/decisions/ADR-002-sqlite-wal-en-servidor-central.md), [ADR-003](./05-architecture/decisions/ADR-003-stack-rust-tauri-v2.md) | Decisiones arquitectónicas (`ADR-001` a `ADR-003` en `VALIDATED`) |
| `06-ux-ui/` | [ux-ui-design.md](./06-ux-ui/ux-ui-design.md) | Principios UX, navegación, microinteracciones, menú contextual, modo claro y PDFs |
| `07-technical-standards/` | [versioning-and-git-workflow.md](./07-technical-standards/versioning-and-git-workflow.md), [rust-and-tauri-guidelines.md](./07-technical-standards/rust-and-tauri-guidelines.md) | Versionado SemVer, GitHub Flow, CI/CD y guías de Rust/Tauri v2 |
| `08-quality/` | [test-strategy.md](./08-quality/test-strategy.md), [traceability-matrix.md](./08-quality/traceability-matrix.md), [quality-checklist.md](./08-quality/quality-checklist.md) | Estrategia de pruebas (`TC-001` a `TC-020`), trazabilidad integral e informe final Etapa 10 |
| `09-operations/` | [installation.md](./09-operations/installation.md), [updates.md](./09-operations/updates.md), [backups-and-recovery.md](./09-operations/backups-and-recovery.md), [maintenance.md](./09-operations/maintenance.md) | Instalación en 3 PCs Windows, auto-actualizaciones, backups/recuperación y mantenimiento |

---

## Nomenclatura de identificadores

Todos los identificadores son estables y correlativos. **No se reutilizan** cuando un elemento se elimina o deja de estar vigente.

| Prefijo | Tipo de elemento | Ejemplo |
| :--- | :--- | :--- |
| `VIS` | Documento de visión | `VIS-001` |
| `RN` | Regla de negocio | `RN-001` |
| `CUR` | Caso de uso resumen | `CUR-001` |
| `CRE` | Caso de uso resumen estructurado | `CRE-001` |
| `CUU` | Caso de uso usuario | `CUU-001` |
| `RF` | Requerimiento funcional | `RF-001` |
| `RNF` | Requerimiento no funcional | `RNF-001` |
| `ADR` | Registro de decisión arquitectónica | `ADR-001` |
| `DEC` | Decisión o cuestión de proyecto | `DEC-001` |
| `TC` | Caso de prueba | `TC-001` |

---

## Estados de decisiones y cuestiones

Estos tres estados se aplican de forma obligatoria en toda la documentación:

| Estado | Significado | Quién puede asignarlo |
| :--- | :--- | :--- |
| `OPEN` | Cuestión abierta sin decisión tomada. Puede incluir análisis y propuestas. | Equipo de análisis / responsable |
| `CLOSED` | Decisión adoptada por el responsable del proyecto, pendiente de validación formal. | Responsable del proyecto |
| `VALIDATED` | Decisión revisada y aprobada expresamente como definitiva. | Únicamente el responsable del proyecto |

> Las 23 decisiones (`DEC-001` a `DEC-023`), las 24 reglas de negocio (`RN-001` a `RN-024`) y los 3 ADRs (`ADR-001` a `ADR-003`) fueron aprobados expresamente y se encuentran en estado `VALIDATED`.

---

## Convenciones documentales

- **Idioma:** Español, manteniendo terminología consistente con el [glosario](./00-project/glossary.md).
- **Control de versiones:** El historial de cambios reside en Git; no se mantienen tablas manuales de versiones, fechas ni autores dentro de los documentos.
- **Trazabilidad:** Las referencias entre documentos utilizan enlaces relativos en Markdown e identificadores estables.
- **Diagramas:** Se escriben en **Mermaid** como texto versionable, priorizando diagramas pequeños, legibles y con propósito concreto.
- **Contradicciones:** Toda contradicción entre fuentes se registra como cuestión `OPEN` en [decisions-and-open-issues.md](./01-business/decisions-and-open-issues.md), identificando fuentes y documentos afectados.
- **Alcance positivo:** Los documentos describen exclusivamente lo que forma parte del sistema a construir.
- **Tamaño y claridad:** Preferir tablas y secciones breves sobre prosa extensa; dividir un documento cuando adquiera más de una responsabilidad.

---

## Fuentes de referencia

### Activa en el repositorio

| Archivo | Uso en la documentación |
| :--- | :--- |
| `../LISTA0112.xlsx` | Lista de precios real de Pedemonte Materiales (emisión `02/12/2025`, 2.174 productos/conceptos y 97 filas separadoras de categoría en `Hoja1`). Referencia para catálogo e importación. |

### Antecedentes analizados y retirados del repositorio

En la etapa inicial se incorporaron temporalmente el relevamiento previo técnico y funcional del sistema anterior y documentos de ejemplo de formato (`VIS`, `CUR`, `CRE`, `CUU`, `RN` y `Matriz CRUD`). Una vez volcados sus hallazgos y adaptadas sus estructuras a las plantillas y documentos de `docs/`, esos archivos temporales fueron retirados del repositorio ([DEC-006](./01-business/decisions-and-open-issues.md#dec-006---incorporación-del-relevamiento-previo-del-sistema-anterior), [DEC-007](./01-business/decisions-and-open-issues.md#dec-007---incorporación-de-plantillas-y-documentos-de-ejemplo-de-referencia)).
