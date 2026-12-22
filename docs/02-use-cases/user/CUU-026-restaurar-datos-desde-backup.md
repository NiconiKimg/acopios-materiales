# CUU-026 - Restaurar datos desde backup

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Restaurar de forma segura la base de datos a partir de un backup previamente validado, generando antes una copia de emergencia del estado actual.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** Existe un archivo de backup seleccionado (de la lista `CUU-025` o elegido manualmente en disco).
- **Disparador:** El Operador selecciona "Restaurar" en **Configuración**.

**Camino básico:**

1. El Operador elige el backup a restaurar.
2. `pedemonte-server` verifica checksum `SHA-256`, integridad estructural (`PRAGMA integrity_check`) y compatibilidad de versión de esquema **antes** de pedir confirmación.
3. El sistema muestra fecha, hora y versión del backup advirtiendo que reemplazará los datos actuales y solicita confirmación explícita.
4. Al confirmar, `pedemonte-server`: (a) pausa nuevas escrituras de los 3 puestos; (b) genera un backup de emergencia `PRE_RESTORE` del estado actual y lo registra en `registros_backup`; (c) reemplaza la base activa; (d) verifica integridad y reanuda operación.
5. El sistema informa el éxito y recarga los datos en pantalla.

**Caminos alternativos:**

- `2.a <durante> El archivo está corrupto, incompleto o es incompatible:`
  - `2.a.1` El sistema rechaza la restauración sin tocar la base activa e informa el motivo claro.
- `4.a <durante> Falla la restauración:`
  - `4.a.1` El sistema revierte automáticamente utilizando la copia `PRE_RESTORE` e informa el incidente.

**Postcondiciones (de sistema):**
- **Éxito:** Base restaurada y verificada, copia `PRE_RESTORE` conservada.
- **Fracaso:** Base activa intacta.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `seleccionBackup` | `ruta_o_id_backup` |
| 5 | S | `resultadoRestauracion` | `mensaje_exito + version_esquema` |

**Referencias:** `RN-005`, `RF-028`, `RNF-011`.
