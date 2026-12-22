# CUU-003 - Consultar clientes

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Buscar y visualizar clientes registrados (activos o inactivos) y sus obras asociadas.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador ingresa a Clientes y Obras o inicia la búsqueda de un cliente.

**Camino básico:**

1. El Operador ingresa criterios de búsqueda (nombre, apellido, apodo o DNI/CUIT) y opcionalmente selecciona incluir inactivos.
2. El sistema consulta y pagina los resultados en base de datos mostrando datos básicos y cantidad de obras.
3. El Operador selecciona un cliente y el sistema muestra su ficha y el listado de obras con sus saldos separados.

**Caminos alternativos:**

- `2.a <durante> No se encuentran coincidencias:`
  - `2.a.1` El sistema muestra estado vacío con opción de limpiar filtros o registrar un nuevo cliente (`<CUU-001 Registrar cliente>`).

**Postcondiciones (de sistema):**
- **Éxito:** Listado o ficha visualizada sin alterar datos.

**Postcondiciones (de negocio):**
- **Éxito:** El Operador identifica rápidamente al cliente y accede a sus obras y operaciones.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `filtrosBusqueda` | `(texto_busqueda) + incluir_inactivos + pagina` |
| 2 | S | `listaClientes` | `total_registros + 1{resumen_cliente}n` |
| 3 | S | `fichaCliente` | `datos_cliente + 0{resumen_obra}n` |

**Referencias:** `RN-006`, `RN-011`, `RF-002`, `RNF-004`.
