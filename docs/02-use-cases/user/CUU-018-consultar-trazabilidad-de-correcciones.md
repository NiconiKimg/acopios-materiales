# CUU-018 - Consultar trazabilidad de correcciones

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Consultar el historial detallado de ediciones, anulaciones, reversiones, cambios, devoluciones y ajustes realizados sobre una operación o en un período.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador selecciona "Ver trazabilidad" en una operación o consulta el registro de correcciones desde Movimientos.

**Camino básico:**

1. El Operador accede a la vista de trazabilidad (filtrada por operación específica o por rango de fechas/tipo de acción).
2. El sistema consulta `registros_correccion` ordenado cronológicamente de más reciente a más antiguo.
3. El sistema muestra acción, motivo, valor anterior, valor nuevo, fecha/hora y computadora origen.

**Postcondiciones (de sistema):**
- **Éxito:** Evidencia histórica visualizada sin modificar datos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `filtroTrazabilidad` | `(entidad + entidad_id) + (fecha_desde) + (fecha_hasta) + (accion)` |
| 3 | S | `listaCorrecciones` | `0{registro_correccion}n` |

**Referencias:** `RN-003`, `RN-021`, `RN-022`, `RF-019`, `RNF-007`.
