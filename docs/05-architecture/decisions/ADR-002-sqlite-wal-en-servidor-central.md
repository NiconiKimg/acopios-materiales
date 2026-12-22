# ADR-002 - SQLite en modo WAL detrás de `pedemonte-server` frente a PostgreSQL

- **Estado:** `VALIDATED`

## Contexto

Con la arquitectura cliente-servidor aprobada en [ADR-001](./ADR-001-arquitectura-servidor-cliente-workspace.md) (`VALIDATED`), **un único proceso (`pedemonte-server`)** en la PC Principal gestiona el acceso a la base de datos para las 3 computadoras Windows ([DEC-013](../../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo)).

## Problema

¿Qué motor de base de datos ofrece el mejor equilibrio entre confiabilidad transaccional, simplicidad de instalación/mantenimiento y backups locales para 3 puestos en red local sin administrador de base de datos?

## Alternativas analizadas

### Alternativa 1 - SQLite 3 (modo WAL) embebido en `pedemonte-server`
- **Ventajas:**
  - Cero instalación y mantenimiento de motor externo en Windows.
  - Base de datos autocontenida en un único archivo (ideal para `VACUUM INTO`, checksum `SHA-256`, retención diaria y exportación a pendrive).
  - Excelente rendimiento para 3 puestos concurrentes (decenas de miles de filas responden en pocos milisegundos con índices adecuados).
  - Transacciones ACID completas con `PRAGMA foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000` y transacciones `IMMEDIATE` en escrituras críticas.
- **Desventajas:**
  - Escrituras serializadas (un único escritor a la vez); completamente suficiente para 3 operadores en mostrador, pero no apto para cientos de escritores simultáneos.

### Alternativa 2 - PostgreSQL local en la PC Principal
- **Ventajas:**
  - Concurrencia de múltiples escritores MVCC sin serializar tabla completa y tipos nativos `NUMERIC` muy completos.
- **Desventajas:**
  - Requiere instalar, configurar, actualizar y respaldar un servidor PostgreSQL aparte en Windows (mayor riesgo de fallo de instalación, consumo de RAM y complejidad de soporte en el corralón).
  - Backups y restauraciones requieren empaquetar o invocar utilidades externas (`pg_dump`/`pg_restore`).

## Decisión propuesta

Adoptar **Alternativa 1 (SQLite 3 en modo WAL gestionado exclusivamente por `pedemonte-server`)**, manteniendo las consultas y migraciones limpias en `sqlx` (ANSI SQL portable) por si en el futuro hubiera un crecimiento inesperado que justifique migrar a PostgreSQL.

## Consecuencias positivas

- Instalación de la PC Principal en minutos, sin depender de servicios de terceros.
- Backups diarios verificados y restauración extremadamente simples y confiables (`VACUUM INTO` + `PRAGMA integrity_check`).
- Rendimiento sobresaliente para el volumen real de Pedemonte Materiales (~2.200 productos y miles de movimientos anuales).

## Consecuencias negativas

- Las escrituras concurrentes se serializan dentro de `pedemonte-server` (mitigado con transacciones breves y `busy_timeout`).
- Los importes y cantidades deben almacenarse como `INTEGER` escalado (centavos / milésimas) para garantizar precisión exacta.

## Referencias

- SQLite Write-Ahead Logging: https://www.sqlite.org/wal.html (consultado 2026-12-21)
- SQLite Appropriate Uses: https://www.sqlite.org/whentouse.html (consultado 2026-12-21)
- [DEC-013](../../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo), [physical-data-model.md](../../04-domain-and-data/physical-data-model.md)
