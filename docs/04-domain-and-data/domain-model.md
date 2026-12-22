# Modelo de Dominio - Pedemonte Materiales

Representación conceptual de los conceptos del negocio, relaciones, objetos de valor, ciclos de vida e invariantes de **Pedemonte Materiales**, independiente de la tecnología de persistencia.

## Índice

- [Diagrama de dominio](#diagrama-de-dominio)
- [Entidades principales](#entidades-principales)
- [Objetos de valor](#objetos-de-valor)
- [Estados y ciclos de vida](#estados-y-ciclos-de-vida)
- [Invariantes del dominio](#invariantes-del-dominio)
- [Documentos relacionados](#documentos-relacionados)

---

## Diagrama de dominio

```mermaid
classDiagram
    Cliente "1" --> "0..*" Obra : posee
    Obra "1" --> "0..*" Acopio : agrupa
    Obra "1" --> "0..*" PagoAporte : recibe
    Obra "1" --> "0..*" Entrega : registra
    Obra "1" --> "0..*" EntregaDirecta : registra
    Obra "1" --> "0..*" Movimiento : consolida

    Producto "1" --> "0..*" HistorialPrecio : evoluciona
    Producto "1" --> "0..*" Acopio : referencia
    Producto "1" --> "0..*" DetalleEntrega : incluye
    Producto "1" --> "0..*" EntregaDirecta : incluye

    Acopio "1" --> "0..*" DetalleEntrega : es_consumido_por
    Entrega "1" --> "1..*" DetalleEntrega : contiene
    PagoAporte "1" --> "0..*" ImputacionAporte : se_aplica_en
    Acopio "0..1" <-- "0..*" ImputacionAporte : cubre
    Entrega "0..1" <-- "0..*" ImputacionAporte : cubre

    Movimiento "1" --> "0..*" RegistroCorreccion : registra_cambios
```

---

## Entidades principales

| Entidad | Responsabilidad conceptual | Atributos clave |
| :--- | :--- | :--- |
| **`Cliente`** | Titular comercial que opera con el corralón y puede tener múltiples obras. | `id`, `nombre_razon_social`, `apellido` (opcional en persona jurídica), `dni_cuit` (único), `telefono`, `apodo` (opcional), `observaciones` (opcional), `estado` (`ACTIVO` / `INACTIVO`) |
| **`Obra`** | Proyecto o dirección de construcción perteneciente a un cliente; unidad contable independiente para saldos y movimientos. | `id`, `cliente`, `nombre`, `direccion`, `observaciones` (opcional), `estado` (`ACTIVA` / `FINALIZADA` / `INACTIVA`) |
| **`Producto`** | Artículo o concepto del catálogo (materiales, servicios o ítems comodín `\$0,01`). | `id` (autoincremental), `codigo` (texto normalizado), `descripcion` (incluye unidad/presentación), `categoria` (opcional), `precio_actual` (`PrecioDobleIva`), `activo` |
| **`HistorialPrecio`** | Registro cronológico de cada cambio de precio de catálogo de un producto. | `id`, `producto`, `precio` (`PrecioDobleIva`), `fecha_vigencia`, `origen` (`ALTA` / `EDICION` / `IMPORTACION` / `ACOPIO`) |
| **`Acopio`** | Compromiso de compra anticipada de una cantidad de un producto para una obra, congelando precio unitario y descuento/precio especial aplicado. | `id`, `obra`, `producto`, `cantidad_comprometida`, `cantidad_entregada`, `precio_referencia`, `descuento_porcentaje`, `precio_aplicado` (`PrecioDobleIva`), `fecha`, `estado`, `observaciones`, `trazabilidad` |
| **`PagoAporte`** | Ingreso de dinero realizado para una obra (pago vinculado a acopio o aporte libre a cuenta consumible en orden FIFO). | `id`, `obra`, `monto_total`, `monto_remanente_fifo`, `fecha_pago`, `medio_pago`, `numero_recibo`, `estado`, `observaciones`, `trazabilidad` |
| **`ImputacionAporte`** | Registro de consumo de un tramo específico de `PagoAporte` sobre un acopio o retiro, conservando el precio histórico de la fecha del aporte. | `id`, `pago_aporte`, `acopio` (opcional), `entrega` (opcional), `monto_imputado`, `fecha_precio_aplicado`, `precio_historico_aplicado`, `estado` |
| **`Entrega`** | Salida física de materiales hacia una obra, con datos del retirador y vínculo explícito hacia los lotes de acopio consumidos. | `id`, `obra`, `fecha_entrega`, `retirador_nombre`, `retirador_dni`, `estado`, `observaciones`, `trazabilidad` |
| **`DetalleEntrega`** | Ítem entregado contra un acopio específico de la obra. | `id`, `entrega`, `acopio`, `producto`, `cantidad`, `precio_aplicado` (`PrecioDobleIva`) |
| **`EntregaDirecta`** | Retiro de material sin acopio previo o excedente por encima de lo disponible en un acopio, contabilizado en **cuenta separada** del saldo de acopios. | `id`, `obra`, `entrega`, `producto`, `cantidad`, `precio_aplicado` (`PrecioDobleIva`), `origen` (`SIN_ACOPIO` / `EXCEDENTE`), `acopio_origen` (opcional), `estado` |
| **`Movimiento`** | Asiento unificado del historial cronológico de la obra (acopio, pago, entrega, entrega directa, devolución, cambio, ajuste o anulación). | `id`, `obra`, `tipo`, `referencia_entidad`, `referencia_id`, `monto` (opcional), `descripcion`, `fecha`, `estado`, `trazabilidad` |
| **`RegistroCorreccion`** | Evidencia histórica de toda edición, anulación, reversión o ajuste manual aplicado sobre una operación. | `id`, `entidad`, `entidad_id`, `accion`, `motivo` (obligatorio), `valor_anterior`, `valor_nuevo`, `trazabilidad` |
| **`ConfiguracionNegocio`** | Datos comerciales editables del corralón para comprobantes PDF y carpeta local de backups. | `id`, `nombre_comercial`, `direccion`, `telefono`, `cuit`, `email`, `carpeta_backups`, `frecuencia_backup` |
| **`RegistroBackup`** | Constancia de cada backup local generado o restaurado con su resultado de verificación. | `id`, `ruta_archivo`, `tamano_bytes`, `sha256`, `version_esquema`, `tipo` (`AUTOMATICO_DIARIO` / `PRE_UPDATE` / `PRE_RESTORE` / `MANUAL`), `estado`, `detalle_error`, `fecha` |

---

## Objetos de valor

| Objeto de valor | Componentes | Propósito |
| :--- | :--- | :--- |
| **`DineroExacto`** | `centavos` (entero exacto) | Evitar errores de redondeo de punto flotante binario en todos los cálculos monetarios (`RNF-002`). |
| **`PrecioDobleIva`** | `sin_iva` (`DineroExacto`), `con_iva` (`DineroExacto`) | Representar explícitamente ambos precios sin ambigüedad (`RN-015`). |
| **`MetadatoTrazabilidad`** | `fecha_hora`, `equipo` (hostname/ID de puesto) | Registrar automáticamente cuándo y desde qué computadora se ejecutó cada operación (`RN-003`, `DEC-015`). |
| **`MotivoCorreccion`** | Texto obligatorio no vacío | Justificar ediciones, anulaciones, reversiones, devoluciones y ajustes manuales (`RN-020` a `RN-022`). |

---

## Estados y ciclos de vida

Cada transición indica explícitamente el caso de uso (`CUU-XXX : Nombre`) que la provoca.

### Máquina de estados: `Cliente`

```mermaid
stateDiagram-v2
    [*] --> ACTIVO : CUU-001 : Registrar cliente
    ACTIVO --> ACTIVO : CUU-002 : Actualizar datos de cliente
    ACTIVO --> INACTIVO : CUU-006 : Dar de baja logica (con historial)
    INACTIVO --> ACTIVO : CUU-006 : Reactivar cliente
    ACTIVO --> [*] : CUU-006 : Eliminar fisicamente (sin relaciones)
```

### Máquina de estados: `Obra`

```mermaid
stateDiagram-v2
    [*] --> ACTIVA : CUU-004 : Registrar obra
    ACTIVA --> ACTIVA : CUU-005 : Actualizar datos o estado de obra
    ACTIVA --> FINALIZADA : CUU-005 : Actualizar datos o estado de obra
    ACTIVA --> INACTIVA : CUU-005 : Actualizar datos o estado de obra
    FINALIZADA --> ACTIVA : CUU-005 : Actualizar datos o estado de obra
    INACTIVA --> ACTIVA : CUU-005 : Actualizar datos o estado de obra
```

### Máquina de estados: `Acopio`

```mermaid
stateDiagram-v2
    [*] --> VIGENTE : CUU-007 : Registrar acopio
    VIGENTE --> VIGENTE : CUU-009 : Registrar entrega parcial
    VIGENTE --> COMPLETADO : CUU-009 : Registrar entrega (saldo pendiente 0)
    COMPLETADO --> VIGENTE : CUU-017 : Revertir entrega o devolucion
    VIGENTE --> VIGENTE : CUU-015 : Modificar operacion o ajuste manual
    VIGENTE --> ANULADO : CUU-016 : Anular operacion registrada
    COMPLETADO --> ANULADO : CUU-016 : Anular operacion registrada
```

### Máquina de estados: `PagoAporte`, `Entrega` y `EntregaDirecta`

```mermaid
stateDiagram-v2
    [*] --> CONFIRMADO : CUU-008 : Registrar pago o aporte / CUU-009 : Registrar entrega
    CONFIRMADO --> CONFIRMADO : CUU-015 : Modificar operacion registrada
    CONFIRMADO --> ANULADO : CUU-016 : Anular operacion registrada
    CONFIRMADO --> REVERTIDO : CUU-017 : Revertir operacion / devolucion / cambio
```

### Máquina de estados: `Producto`

```mermaid
stateDiagram-v2
    [*] --> ACTIVO : CUU-019 : Registrar producto / CUU-022 : Importar lista de precios
    ACTIVO --> ACTIVO : CUU-020 : Actualizar producto / CUU-022 : Importar lista de precios
    ACTIVO --> INACTIVO : CUU-020 : Actualizar producto o estado
    INACTIVO --> ACTIVO : CUU-020 : Actualizar producto o estado
```

---

## Invariantes del dominio

1. **Unicidad de documento:** no existen dos `Cliente` con el mismo `dni_cuit` (`RN-012`).
2. **Precio aplicado inmutable frente al catálogo:** cambios en `Producto.precio_actual` nunca modifican `Acopio`, `DetalleEntrega` ni `EntregaDirecta` existentes (`RN-001`).
3. **Remanente FIFO acotado:** para todo `PagoAporte`, `0 <= monto_remanente_fifo <= monto_total` (`RN-008`).
4. **Separación contable:** `EntregaDirecta` nunca altera el saldo de acopios ni crea un `Acopio` ficticio de cantidad `0` (`RN-009`, `RN-010`).
5. **Trazabilidad de correcciones:** todo `RegistroCorreccion` exige `motivo` no vacío y `MetadatoTrazabilidad` completo (`RN-003`, `RN-021`, `RN-022`).
6. **Consistencia de cantidades:** para todo `Acopio` vigente, `cantidad_entregada` coincide exactamente con la suma de `DetalleEntrega.cantidad` activos vinculados a ese acopio (ajustada por devoluciones/cambios confirmados).

---

## Documentos relacionados

- [Modelo lógico de datos](./logical-data-model.md)
- [Modelo físico de datos](./physical-data-model.md)
- [Integridad y consistencia](./data-integrity.md)
- [Matriz CRUD del dominio](../02-use-cases/matrices/crud-domain-model.md)
