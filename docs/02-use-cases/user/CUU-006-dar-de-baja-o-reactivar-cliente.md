# CUU-006 - Dar de baja o reactivar cliente

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Dar de baja un cliente (eliminación física si no tiene relaciones o baja lógica si tiene historial) o reactivar un cliente previamente desactivado.
- **Actor primario:** Operador.
- **Precondiciones (de sistema):** El cliente existe en el sistema.
- **Disparador:** El Operador selecciona "Dar de baja" o "Reactivar" desde la ficha o menú contextual del cliente.

**Camino básico (baja con historial):**

1. El Operador solicita dar de baja un cliente activo. El sistema verifica si posee obras o movimientos registrados.
2. Al detectar relaciones existentes, el sistema informa que se aplicará baja lógica conservando todo el historial y pide confirmación.
3. El Operador confirma la acción.
4. El sistema marca `activo = 0` e informa que el cliente quedó inactivo y puede reactivarse cuando se requiera.

**Caminos alternativos:**

- `1.a <durante> El cliente no posee obras ni movimientos asociados:`
  - `1.a.1` El sistema advierte que se eliminará físicamente de forma permanente y solicita confirmación explícita.
  - `1.a.2` Al confirmar, el sistema ejecuta la eliminación física (`DELETE`).
- `1.b <previo> El cliente se encuentra inactivo y el Operador solicita reactivarlo:`
  - `1.b.1` El sistema marca `activo = 1` e informa que el cliente vuelve a estar disponible en el listado principal.
- `3.a <durante> El Operador cancela la confirmación:`
  - `3.a.1` No se realiza ningún cambio.

**Postcondiciones (de sistema):**
- **Éxito:** Cliente desactivado lógicamente (historial intacto).
- **Éxito alternativo:** Cliente eliminado físicamente (si no tenía relaciones) o reactivado (`activo = 1`).
- **Fracaso:** Sin cambios.

**Postcondiciones (de negocio):**
- **Éxito:** El listado activo refleja únicamente los clientes operativos sin perder trazabilidad histórica.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `solicitudCambioEstado` | `cod_cliente + accion([BAJA | REACTIVAR])` |
| 4 | S | `resultadoEstado` | `tipo_accion_aplicada + mensaje_exito` |

**Referencias:** `RN-011`, `RF-004`.
