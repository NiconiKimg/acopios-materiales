# CUU-024 - Configurar backups automáticos y carpeta destino

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Seleccionar la carpeta local donde se guardan los backups en la PC Principal y configurar la programación de los backups automáticos diarios.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** `pedemonte-server` operativo y `configuracion_negocio` inicializada.
- **Disparador:** El Operador ingresa a la sección de Backups dentro de **Configuración**.

**Camino básico:**

1. El sistema muestra la carpeta destino actual y la frecuencia configurada (`DIARIA`).
2. El Operador selecciona una nueva carpeta local (en la PC Principal) y/o ajusta la configuración de programación diaria, y confirma.
3. `pedemonte-server` valida que la carpeta exista (o la crea) y tenga permisos de escritura.
4. El sistema actualiza `configuracion_negocio` y reprograma la tarea diaria automática.

**Caminos alternativos:**

- `3.a <durante> La carpeta seleccionada no es escribible o no es válida:`
  - `3.a.1` El sistema informa el error y conserva la configuración previa.

**Postcondiciones (de sistema):**
- **Éxito:** Carpeta destino y programación diaria actualizadas y persistidas en `configuracion_negocio`.
- **Fracaso:** Sin cambios en la configuración previa.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `configBackup` | `carpeta_backups + frecuencia_backup` |
| 4 | S | `confirmacionConfig` | `mensaje_exito` |

**Referencias:** `RN-005`, `RN-024`, `RF-027`, `RNF-011`.
