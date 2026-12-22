# CUU-027 - Configurar datos comerciales del negocio

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Editar los datos comerciales de Pedemonte Materiales que se imprimen en encabezados y pies de los 4 comprobantes PDF sin necesidad de recompilar la aplicación.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** `pedemonte-server` operativo y `configuracion_negocio` inicializada (`id = 1`).
- **Disparador:** El Operador ingresa a "Datos del negocio" en **Configuración**.

**Camino básico:**

1. El sistema muestra los datos comerciales actuales (`nombre_comercial`, `direccion`, `telefono`, `cuit`, `email`).
2. El Operador edita los campos necesarios y confirma el guardado.
3. El sistema valida los campos obligatorios y actualiza `configuracion_negocio` en `pedemonte-server`.
4. El sistema informa el éxito; los cambios se reflejan en el próximo PDF emitido desde cualquiera de las 3 PCs.

**Caminos alternativos:**

- `3.a <durante> Campos obligatorios vacíos:`
  - `3.a.1` El sistema informa el error y mantiene los valores previos.

**Postcondiciones (de sistema):**
- **Éxito:** Datos comerciales actualizados en el servidor y compartidos por las 3 PCs.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `datosNegocio` | `nombre_comercial + direccion + telefono + cuit + email` |
| 4 | S | `confirmacionDatos` | `mensaje_exito` |

**Referencias:** `RN-024`, `RF-026`.
