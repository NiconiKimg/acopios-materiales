# CUU-023 - Ejecutar backup manual

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Generar bajo demanda una copia de respaldo consistente y verificada de la base de datos en la carpeta configurada en la PC Principal.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** `pedemonte-server` operativo y carpeta destino de backups accesible.
- **Disparador:** El Operador selecciona "Crear backup ahora" en **Configuración**.

**Camino básico:**

1. El Operador solicita generar un backup manual.
2. `pedemonte-server` ejecuta un volcado consistente en caliente (`VACUUM INTO`) hacia la carpeta configurada, calcula el hash `SHA-256`, ejecuta `PRAGMA integrity_check` y `PRAGMA foreign_key_check` sobre la copia.
3. El sistema registra el resultado (`OK`) en `registros_backup` e informa al Operador el nombre del archivo y su tamaño.

**Caminos alternativos:**

- `2.a <durante> Falla la escritura (disco lleno o ruta inaccesible) o la verificación de integridad:`
  - `2.a.1` El sistema registra el error en `registros_backup`, elimina el archivo incompleto e informa el motivo en lenguaje claro.

**Postcondiciones (de sistema):**
- **Éxito:** Backup verificado y registrado en `registros_backup` con checksum `SHA-256`.
- **Fracaso:** No quedan archivos corruptos registrados como válidos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `solicitudBackup` | `tipo(MANUAL)` |
| 3 | S | `resultadoBackup` | `ruta_archivo + tamano_bytes + sha256 + estado` |

**Referencias:** `RN-005`, `RN-024`, `RF-027`, `RNF-011`.
