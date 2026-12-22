# CUU-001 - Registrar cliente

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar un nuevo cliente en el sistema para poder asociarle obras, acopios, pagos y entregas.
- **Actor primario:** Operador.
- **Otros actores:** Cliente (provee los datos de contacto e identificación).
- **Precondiciones (de negocio):** El cliente no se encuentra registrado previamente como activo o se requiere su alta.
- **Precondiciones (de sistema):** El sistema está conectado al servicio central.
- **Disparador:** El Operador inicia el alta de un nuevo cliente.

**Camino básico:**

1. El Operador solicita registrar un nuevo cliente. El sistema presenta el formulario de alta.
2. El Operador ingresa los datos del cliente y confirma el guardado.
3. El sistema valida los datos obligatorios y las reglas de unicidad vigentes.
4. El sistema registra el cliente como activo e informa el resultado exitoso.

**Caminos alternativos:**

- `2.a <durante> El Operador cancela el alta:`
  - `2.a.1` El sistema cierra el formulario sin persistir datos.
- `3.a <durante> Faltan campos obligatorios o el formato es inválido:`
  - `3.a.1` El sistema informa los campos a corregir y mantiene el formulario editable.
- `3.b <durante> Ya existe un cliente con el mismo DNI:`
  - `3.b.1` El sistema informa la duplicidad e impide crear un registro repetido.

**Postcondiciones (de sistema):**

- **Éxito:** Nuevo cliente persistido en estado activo y disponible en búsquedas y formularios de obras.
- **Éxito alternativo:** No corresponde.
- **Fracaso:** No se registra ningún cliente ni se alteran registros existentes.

**Postcondiciones (de negocio):**

- **Éxito:** El cliente queda habilitado para registrar obras y operaciones comerciales.
- **Éxito alternativo:** No corresponde.
- **Fracaso:** El cliente no queda dado de alta.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `ingresaDatosCliente` | `datos_cliente(e)` |
| 3.a.1 | S | `errorValidacion` | `mensaje_error_validacion` |
| 3.b.1 | S | `errorDniDuplicado` | `mensaje_error_duplicado` |
| 4 | S | `confirmacionAlta` | `cod_cliente + mensaje_exito` |

**Estructura de datos:**

```text
datos_cliente(e) = nombre + (apellido) + (dni) + (telefono) + (observaciones)
```

**Elementos de datos:**

- `cod_cliente`: Identificador interno asignado al cliente.
- `mensaje_exito`: Confirmación de que el cliente fue registrado correctamente.
- `mensaje_error_validacion`: Indicación comprensible de los campos obligatorios o con formato inválido.
- `mensaje_error_duplicado`: Aviso de que ya existe un cliente registrado con ese documento.

**Aclaraciones:**

- Según [RN-012](../../01-business/business-rules.md#rn-012---unicidad-de-dni-o-cuit-del-cliente) y [RN-018](../../01-business/business-rules.md#rn-018---datos-obligatorios-de-clientes-obras-pagos-y-retiradores), son obligatorios Nombre / Razón social, DNI o CUIT (único) y Teléfono; **Apellido** es obligatorio para persona física y **puede quedar vacío** en persona jurídica (Razón social + CUIT); apodo y observaciones son opcionales.

**Referencias:** `RN-012`, `RN-018`, `DEC-012`.
