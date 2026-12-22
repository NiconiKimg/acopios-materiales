# CUU-005 - Actualizar datos o estado de obra

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Modificar nombre, dirección, observaciones o estado (`ACTIVA`, `FINALIZADA`, `INACTIVA`) de una obra existente.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** La obra existe y pertenece a un cliente registrado.
- **Disparador:** El Operador selecciona editar datos o cambiar el estado desde la obra o su menú contextual.

**Camino básico:**

1. El Operador solicita editar la obra. El sistema muestra el formulario con sus datos y estado actuales.
2. El Operador modifica los campos o el estado y confirma el guardado.
3. El sistema valida los campos obligatorios (nombre y dirección) y actualiza el registro.
4. El sistema informa el resultado exitoso sin alterar acopios ni movimientos históricos.

**Caminos alternativos:**

- `2.a <durante> El Operador cancela la edición:`
  - `2.a.1` El sistema cierra el formulario sin persistir cambios.
- `3.a <durante> Falta nombre o dirección de la obra:`
  - `3.a.1` El sistema informa los campos requeridos y mantiene el formulario editable.

**Postcondiciones (de sistema):**
- **Éxito:** Datos y/o estado de la obra actualizados.
- **Fracaso:** Sin cambios persistidos.

**Postcondiciones (de negocio):**
- **Éxito:** La obra refleja su estado y dirección vigentes para futuras operaciones y comprobantes.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 2 | E | `actualizaObra` | `cod_obra + nombre + direccion + (observaciones) + estado` |
| 4 | S | `confirmacionObra` | `mensaje_exito` |

**Referencias:** `RN-018`, `RF-006`.
