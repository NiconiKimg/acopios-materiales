# CUU-021 - Consultar catálogo e historial de precios

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Buscar productos con índices optimizados (mostrando `Precio s/IVA` y `Precio c/IVA`) y consultar la evolución histórica de precios de un producto.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador ingresa a la sección **Productos** o solicita "Ver historial de precios".

**Camino básico:**

1. El Operador busca por código, descripción o categoría (con opción de ver inactivos) y pagina los resultados.
2. El sistema ejecuta la búsqueda paginada en SQL usando índices y devuelve los productos con ambos precios (`s/IVA` y `c/IVA`).
3. Al seleccionar "Ver historial de precios", el sistema muestra `historial_precios` ordenado de más reciente a más antiguo indicando fecha, ambos precios y origen (`ALTA`, `EDICION`, `IMPORTACION`, `ACOPIO`).

**Postcondiciones (de sistema):**
- **Éxito:** Catálogo o historial consultado sin modificar datos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `filtrosCatalogo` | `(texto) + (categoria) + incluir_inactivos + pagina` |
| 2 | S | `paginaProductos` | `total_registros + 1{producto}n` |
| 3 | S | `historialProducto` | `producto + 0{entrada_historial_precio}n` |

**Referencias:** `RN-015`, `RN-016`, `RF-021`, `RNF-004`, `RNF-014`.
