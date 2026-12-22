# CUU-020 - Actualizar producto o estado

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Modificar los datos, precios (`s/IVA` y `c/IVA`) o estado (`ACTIVO`/`INACTIVO`) de un producto existente sin alterar operaciones históricas.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El producto existe en el catálogo.
- **Disparador:** El Operador selecciona "Editar" o "Activar/Desactivar" en un producto.

**Camino básico:**

1. El Operador modifica código, descripción, categoría, precios (`s/IVA` / `c/IVA`) o estado activo/inactivo y confirma.
2. El sistema valida los campos e importes en decimal exacto.
3. En una única transacción, el sistema actualiza `productos` y, si cambió algún precio, inserta una nueva entrada en `historial_precios` con origen `EDICION`.
4. El sistema informa el éxito preservando intactos los precios de acopios y entregas previas.

**Caminos alternativos:**

- `2.a <durante> Valores inválidos:`
  - `2.a.1` El sistema informa el error sin persistir cambios.

**Postcondiciones (de sistema):**
- **Éxito:** Producto actualizado e historial registrado si cambió precio; operaciones históricas intactas.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `actualizaProducto` | `producto_id + codigo + descripcion + (categoria) + precio_sin_iva + precio_con_iva + activo` |
| 4 | S | `confirmacionEdicion` | `mensaje_exito` |

**Referencias:** `RN-001`, `RN-014`, `RN-015`, `RN-016`, `RF-020`, `RNF-002`.
