# CUU-025 - Consultar backups disponibles

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Visualizar el listado de backups generados en la carpeta configurada junto con su fecha, tipo, tamaño, versión de esquema y estado de verificación.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** `pedemonte-server` operativo.
- **Disparador:** El Operador accede al historial de backups dentro de **Configuración**.

**Camino básico:**

1. El Operador solicita ver los backups disponibles.
2. `pedemonte-server` consulta `registros_backup` ordenado de más reciente a más antiguo y verifica la presencia física de los archivos en `carpeta_backups`.
3. El sistema muestra la lista indicando tipo (`AUTOMATICO_DIARIO`, `PRE_UPDATE`, `PRE_RESTORE`, `MANUAL`), fecha/hora, tamaño, versión y resultado (`OK`/`ERROR`), con opción de exportar una copia a unidad externa o iniciar restauración (`CUU-026`).

**Postcondiciones (de sistema):**
- **Éxito:** Listado actualizado visualizado sin modificar datos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 3 | S | `listaBackups` | `carpeta_actual + 0{registro_backup}n` |

**Referencias:** `RN-005`, `RF-027`, `RNF-011`.
