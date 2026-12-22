# CUU-012 - Consultar historial de entregas

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Consultar las entregas realizadas con búsqueda instantánea, rango de fechas y acceso rápido a remito PDF y WhatsApp.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador ingresa a la sección **Entregas**.

**Camino básico:**

1. El Operador busca por cliente, DNI/CUIT, obra o retirador y/o filtra por rango de fechas.
2. El sistema ejecuta filtro y paginación en SQL devolviendo el total exacto y los registros correspondientes.
3. Desde cada entrega el Operador puede ver el detalle, emitir el remito PDF (`CUU-013`) o preparar el mensaje de WhatsApp (`CUU-014`).

**Caminos alternativos:**

- `2.a <durante> Sin entregas coincidentes:`
  - `2.a.1` El sistema muestra estado vacío con botón para limpiar filtros.

**Postcondiciones (de sistema):**
- **Éxito:** Listado paginado exacto visualizado sin modificar datos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `filtrosEntregas` | `(texto) + (fecha_desde) + (fecha_hasta) + pagina` |
| 2 | S | `paginaEntregas` | `total_registros + 1{resumen_entrega}n` |

**Referencias:** `RN-002`, `RN-009`, `RF-014`, `RNF-004`.
