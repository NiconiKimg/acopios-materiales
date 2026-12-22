# CUU-004 - Registrar obra

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Registrar una nueva obra asociada a un cliente existente para agrupar sus acopios, pagos, entregas y saldos.
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de negocio):** El cliente titular de la obra debe estar identificado.
- **Precondiciones (de sistema):** El cliente debe existir en el sistema y encontrarse activo.
- **Disparador:** El Operador inicia el alta de una obra desde la ficha del cliente.

**Camino básico:**

1. El Operador solicita registrar una nueva obra para el cliente seleccionado. El sistema muestra el formulario de alta de obra.
2. El Operador ingresa los datos de la obra y confirma el guardado.
3. El sistema valida los campos requeridos y registra la obra vinculada al cliente.
4. El sistema informa el registro exitoso y actualiza la lista de obras del cliente.

**Caminos alternativos:**

- `1.a <previo> El cliente no existe en el sistema:`
  - `1.a.1` El Operador registra previamente al cliente invocando `<CUU-001 Registrar cliente>` y luego retoma el paso 1.
- `2.a <durante> El Operador cancela el registro:`
  - `2.a.1` El sistema cierra el formulario sin persistir datos.
- `3.a <durante> Faltan datos obligatorios de la obra:`
  - `3.a.1` El sistema informa el error de validación y conserva los datos ingresados para su corrección.

**Postcondiciones (de sistema):**

- **Éxito:** La nueva obra queda persistida en estado activo y vinculada al cliente correspondiente.
- **Éxito alternativo:** Cliente y obra quedan registrados y vinculados.
- **Fracaso:** No se crea la obra ni se modifica el historial del cliente.

**Postcondiciones (de negocio):**

- **Éxito:** La obra queda lista para recibir registros de acopios, pagos y entregas.
- **Éxito alternativo:** El nuevo cliente y su obra quedan operativos.
- **Fracaso:** No se produce ningún efecto comercial.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `ingresaDatosObra` | `cod_cliente + datos_obra(e)` |
| 3.a.1 | S | `errorValidacion` | `mensaje_error_validacion` |
| 4 | S | `confirmacionAltaObra` | `cod_obra + mensaje_exito` |

**Estructura de datos:**

```text
datos_obra(e) = nombre_obra + (direccion) + (observaciones)
```

**Elementos de datos:**

- `cod_cliente`: Identificador interno del cliente titular.
- `cod_obra`: Identificador interno asignado a la nueva obra.
- `mensaje_exito`: Confirmación del alta de la obra.
- `mensaje_error_validacion`: Indicación de los datos obligatorios faltantes o inválidos.

**Aclaraciones:**

- Según [RN-018](../../01-business/business-rules.md#rn-018---datos-obligatorios-de-clientes-obras-pagos-y-retiradores), **Nombre de la obra** y **Dirección de la obra** son obligatorios; `observaciones` es opcional.

**Referencias:** `DEC-012`, [CUU-001](./CUU-001-registrar-cliente.md).
