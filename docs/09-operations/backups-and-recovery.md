# Estrategia de Backups y Recuperación

Lineamientos técnicos propuestos para proteger los datos de **Pedemonte Materiales** mediante respaldos locales automáticos verificados y un procedimiento seguro de recuperación ([RN-005](../01-business/business-rules.md#rn-005---resguardo-local-automático-y-validación-previa-a-la-restauración)).

> **Estado:** Implementado en `pedemonte-server` con **SQLite 3 en modo WAL** y `VACUUM INTO` (`DEC-013` `VALIDATED`), frecuencia **diaria** (`RN-005`), checksum `SHA-256`, verificación estructural (`PRAGMA integrity_check` y `PRAGMA foreign_key_check`), retención rotativa y restauración segura con copia de emergencia `PRE_RESTORE`.

## Índice

- [Principios de resguardo](#principios-de-resguardo)
- [Mecanismo técnico de backup en caliente](#mecanismo-técnico-de-backup-en-caliente)
- [Verificación de integridad](#verificación-de-integridad)
- [Frecuencia, ubicación y retención](#frecuencia-ubicación-y-retención)
- [Procedimiento de restauración segura](#procedimiento-de-restauración-segura)
- [Protección contra pérdida del equipo servidor](#protección-contra-pérdida-del-equipo-servidor)

---

## Principios de resguardo

1. **Respaldo consistente (nunca copia cruda en caliente):** no copiar el archivo de base de datos directamente con `copy` mientras el servicio atiende escrituras, ya que puede producir copias corruptas o inconsistentes.
2. **Backup verificado:** un backup que no se valida no garantiza recuperación. Cada respaldo generado debe pasar una verificación automática antes de considerarse válido.
3. **Backup no es sincronización:** una carpeta sincronizada replica también borrados o corrupciones accidentales; los backups deben ser copias puntuales inmutables con retención histórica.
4. **Visibilidad sin ruido:** si un backup automático falla o lleva demasiado tiempo sin ejecutarse, la aplicación muestra un aviso claro para que el operador actúe.

---

## Mecanismo técnico de backup en caliente

El servicio central ejecuta el respaldo de forma coordinada con el motor de base de datos:

- **Si se elige SQLite en servidor central (modo WAL):** utilizar la API de backup en línea o el comando SQL `VACUUM INTO '<ruta_destino>'`, que genera una copia consistente y compactada sin detener las lecturas ni corromper archivos `-wal`/`-shm`.
- **Si se elige PostgreSQL local:** utilizar `pg_dump` en formato personalizado (`-Fc`) con compresión, garantizando una instantánea transaccional consistente.

Cada archivo de respaldo incluye marca temporal legible y versión de esquema (por ejemplo: `pedemonte-bkp-2026-12-21_190000-v1.0.0.bkp`), acompañado de su archivo de metadatos/checksum (`.sha256`).

---

## Verificación de integridad

Inmediatamente después de crear cada backup, el servicio central ejecuta automáticamente:

1. **Cálculo y guardado de hash `SHA-256`** del archivo generado.
2. **Validación estructural:**
   - En SQLite: abrir la copia en modo solo lectura y ejecutar `PRAGMA integrity_check;` (debe retornar `ok`) y `PRAGMA foreign_key_check;`.
   - En PostgreSQL: verificar la legibilidad del archivo de volcado con `pg_restore --list`.
3. **Registro de trazabilidad del backup:** fecha, hora, tamaño, versión de esquema, resultado (`OK` / `ERROR`) y motivo si falló. Solo se rotan/eliminan backups antiguos cuando el nuevo backup resultó `OK`.

---

## Frecuencia, ubicación y retención

Propuesta inicial (a ajustar con el responsable):

- **Frecuencia automática (`VALIDATED`):**
  - Un backup **diario** programado (por ejemplo, al cierre de jornada o al primer arranque del día si el equipo estuvo apagado).
  - Un backup automático obligatorio antes de ejecutar cualquier actualización o migración de esquema ([updates.md](./updates.md)).
  - Opción de ejecutar un **backup manual** en un clic desde Configuración.
- **Ubicación local configurable:** por defecto en `%ProgramData%\PedemonteMateriales\backups\`, pero **editable desde Configuración** dentro de la aplicación para elegir otra carpeta o disco local en la PC Principal ([RN-024](../01-business/business-rules.md#rn-024---configuración-editable-del-negocio-y-carpeta-de-backups)).
- **Política de retención rotativa y limpieza manual:**
  - Conservar automáticamente los últimos **14 backups diarios** (descartando los más antiguos cuando se genera un nuevo backup `OK`).
  - Conservar indefinidamente (o hasta limpieza manual) los backups previos a actualizaciones mayores o restauraciones (`PRE_UPDATE`, `PRE_RESTORE`).
  - Desde **Configuración > Backups**, el operador puede seleccionar uno o varios backups y eliminarlos manualmente (`POST /backups/eliminar`); el servidor impide eliminar la selección si dejaría la base sin al menos **1 backup válido (`OK`)**.

---

## Procedimiento de restauración segura

Para evitar sobrescribir datos vigentes con un archivo dañado (defecto registrado en el relevamiento previo del sistema anterior), la restauración sigue siempre estos pasos:

1. **Selección y validación previa:** el operador selecciona un backup disponible (de la lista local o de un archivo externo). El sistema verifica su checksum `SHA-256`, integridad estructural y compatibilidad de versión de esquema antes de continuar.
2. **Confirmación explícita:** se muestra fecha, hora y versión del respaldo elegido advirtiendo que reemplazará los datos actuales.
3. **Pausa controlada de escrituras:** el servicio central entra en modo mantenimiento y rechaza temporalmente nuevas escrituras de los puestos cliente.
4. **Backup de emergencia del estado actual:** antes de reemplazar la base activa, el servicio guarda automáticamente una copia de seguridad del estado actual (`pre-restore-<timestamp>`).
5. **Restauración y verificación:** se restaura la base validada, se verifica conectividad e integridad y se reanuda la operación normal del servicio, **conservando el historial completo de `registros_backup`** (incluyendo la copia `PRE_RESTORE` y los respaldos previos).
6. **Si algo falla durante la restauración:** se revierte automáticamente usando la copia de emergencia tomada en el paso 4.

---

## Protección contra pérdida del equipo servidor

Los backups locales protegen frente a errores humanos o fallos lógicos, pero no frente a robo, incendio o rotura del disco de la PC servidor. Para cubrir ese riesgo de forma simple:

- **Primera versión:** botón simple **"Exportar copia a unidad externa"** (por ejemplo, un pendrive o disco externo guardado fuera del local o en otra PC de la red local) que copia el último backup verificado y su checksum.
- **Evolución prevista:** automatizar el copiado del último backup verificado a una segunda ubicación externa al equipo principal (otra PC de la red local o almacenamiento externo fuera del establecimiento).
