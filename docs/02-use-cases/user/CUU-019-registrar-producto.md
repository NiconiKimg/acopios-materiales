# CUU-019 - Registrar producto

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Dar de alta manualmente un producto o concepto en el catálogo con ambos precios (`s/IVA` y `c/IVA`) en decimal exacto y su entrada inicial en el historial de precios.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El sistema está conectado a `pedemonte-server`.
- **Disparador:** El Operador selecciona "Nuevo producto" en la sección **Productos**.

**Camino básico:**

1. El Operador ingresa código comercial (texto normalizado), descripción (incluyendo unidad/presentación), categoría opcional y `Precio s/IVA` y `Precio c/IVA`.
2. El sistema valida los campos obligatorios y verifica importes `>= 0` en representación decimal exacta.
3. En una única transacción, el sistema crea el producto con `id` autoincremental y registra su precio inicial en `historial_precios` con origen `ALTA`.
4. El sistema informa el alta exitosa.

**Caminos alternativos:**

- `2.a <durante> Datos obligatorios faltantes o precios negativos:`
  - `2.a.1` El sistema informa el error y mantiene el formulario editable.

**Postcondiciones (de sistema):**
- **Éxito:** Producto activo disponible para búsquedas, acopios y entregas, con historial inicial creado.
- **Fracaso:** Sin registros persistidos.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `datosProducto` | `codigo + descripcion + (categoria) + precio_sin_iva + precio_con_iva` |
| 4 | S | `confirmacionProducto` | `cod_producto_id + mensaje_exito` |

**Referencias:** `RN-015`, `RN-016`, `RN-017`, `RF-020`, `RNF-002`.
