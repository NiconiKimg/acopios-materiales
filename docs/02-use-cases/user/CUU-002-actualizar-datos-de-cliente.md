# CUU-002 - Actualizar datos de cliente

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Modificar los datos identificatorios o de contacto de un cliente existente manteniendo la unicidad de su DNI o CUIT.
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de negocio):** El cliente solicita o requiere actualizar sus datos.
- **Precondiciones (de sistema):** El cliente existe en el sistema.
- **Disparador:** El Operador selecciona la opción de editar en la ficha o menú contextual del cliente.

**Camino básico:**

1. El Operador solicita editar el cliente. El sistema muestra el formulario precargado con los datos actuales.
2. El Operador modifica los campos deseados y confirma el guardado.
3. El sistema valida los campos obligatorios y verifica que el DNI/CUIT no esté asignado a otro cliente.
4. El sistema actualiza el registro y muestra confirmación exitosa.

**Caminos alternativos:**

- `2.a <durante> El Operador cancela la edición:`
  - `2.a.1` El sistema descarta los cambios sin modificar la base de datos.
- `3.a <durante> Faltan datos obligatorios o el DNI/CUIT pertenece a otro cliente:`
  - `3.a.1` El sistema informa el error de validación y conserva el formulario editable.

**Postcondiciones (de sistema):**
- **Éxito:** Datos del cliente actualizados y visibles en las 3 PCs.
- **Fracaso:** Sin modificaciones persistidas.

**Postcondiciones (de negocio):**
- **Éxito:** La ficha del cliente refleja la información vigente para futuras operaciones y comprobantes.
- **Fracaso:** Permanece vigente la información anterior.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | S | `datosActualesCliente` | `cod_cliente + datos_cliente(e)` |
| 2 | E | `modificaDatosCliente` | `cod_cliente + datos_cliente(e)` |
| 3.a.1 | S | `errorValidacion` | `mensaje_error` |
| 4 | S | `confirmacionEdicion` | `mensaje_exito` |

**Estructura de datos:**
```text
datos_cliente(e) = nombre_razon_social + (apellido) + dni_cuit + telefono + (apodo) + (observaciones)
```
*(Apellido obligatorio para persona física; opcional/vacío en persona jurídica con Razón social + CUIT.)*

**Referencias:** `RN-012`, `RN-018`, `RF-003`.
