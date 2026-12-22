# CUU-011 - Consultar historial global de movimientos

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Consultar cronológicamente todos los movimientos del sistema con filtros y paginación ejecutados en base de datos.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador ingresa a la sección **Movimientos**.

**Camino básico:**

1. El Operador aplica filtros opcionales (cliente, DNI/CUIT, obra, tipo de movimiento, rango de fechas) y selecciona página.
2. El sistema ejecuta la consulta filtrada y paginada en SQL y devuelve el total exacto y los registros de la página.
3. El Operador selecciona un movimiento para ver su detalle o acceder a acciones de trazabilidad/corrección (`CUU-015` a `CUU-018`).

**Caminos alternativos:**

- `2.a <durante> Sin resultados:`
  - `2.a.1` El sistema muestra estado vacío con opción de limpiar filtros.

**Postcondiciones (de sistema):**
- **Éxito:** Movimientos filtrados y paginados correctamente sin alterar datos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `filtrosMovimientos` | `(texto) + (tipo) + (fecha_desde) + (fecha_hasta) + pagina` |
| 2 | S | `paginaMovimientos` | `total_registros + 1{movimiento}n` |

**Referencias:** `RN-002`, `RN-006`, `RF-013`, `RNF-004`.
