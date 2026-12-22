# Modelo Lógico de Datos - Pedemonte Materiales

Organización relacional normalizada derivada del [modelo de dominio](./domain-model.md), independiente del motor SQL específico.

## Índice

- [Diagrama entidad-relación lógico](#diagrama-entidad-relación-lógico)
- [Definición de entidades y claves](#definición-de-entidades-y-claves)
- [Reglas de integridad referencial y cardinalidades](#reglas-de-integridad-referencial-y-cardinalidades)
- [Documentos relacionados](#documentos-relacionados)

---

## Diagrama entidad-relación lógico

```mermaid
erDiagram
    CLIENTE ||--o{ OBRA : "tiene"
    OBRA ||--o{ ACOPIO : "registra"
    OBRA ||--o{ PAGO_APORTE : "recibe"
    OBRA ||--o{ ENTREGA : "registra"
    OBRA ||--o{ ENTREGA_DIRECTA : "registra"
    OBRA ||--o{ MOVIMIENTO : "consolida"

    PRODUCTO ||--o{ HISTORIAL_PRECIO : "registra"
    PRODUCTO ||--o{ ACOPIO : "es_acopiado_en"
    PRODUCTO ||--o{ DETALLE_ENTREGA : "es_entregado_en"
    PRODUCTO ||--o{ ENTREGA_DIRECTA : "es_entregado_directo"

    ACOPIO ||--o{ DETALLE_ENTREGA : "cubre"
    ACOPIO |o--o{ ENTREGA_DIRECTA : "genera_excedente"
    ENTREGA ||--|{ DETALLE_ENTREGA : "contiene"
    ENTREGA ||--o{ ENTREGA_DIRECTA : "incluye"

    PAGO_APORTE ||--o{ IMPUTACION_APORTE : "aplica"
    ACOPIO |o--o{ IMPUTACION_APORTE : "recibe_imputacion"
    ENTREGA |o--o{ IMPUTACION_APORTE : "recibe_imputacion"

    MOVIMIENTO ||--o{ REGISTRO_CORRECCION : "documenta"
```

---

## Definición de entidades y claves

| Entidad lógica | PK | UK | FKs | Atributos principales |
| :--- | :--- | :--- | :--- | :--- |
| `CLIENTE` | `id` | `dni_cuit` | - | `nombre_razon_social`, `apellido?`, `dni_cuit`, `telefono`, `apodo?`, `observaciones?`, `activo`, `creado_en`, `actualizado_en` |
| `OBRA` | `id` | - | `cliente_id -> CLIENTE` | `nombre`, `direccion`, `observaciones?`, `estado`, `creado_en`, `actualizado_en` |
| `PRODUCTO` | `id` | - | - | `codigo` (no único globalmente por duplicados en planilla), `descripcion`, `categoria?`, `precio_sin_iva`, `precio_con_iva`, `activo`, `actualizado_en` |
| `HISTORIAL_PRECIO` | `id` | - | `producto_id -> PRODUCTO` | `precio_sin_iva`, `precio_con_iva`, `vigente_desde`, `origen` |
| `ACOPIO` | `id` | - | `obra_id -> OBRA`, `producto_id -> PRODUCTO` | `cantidad_comprometida`, `cantidad_entregada`, `precio_ref_sin_iva`, `precio_ref_con_iva`, `descuento_pct`, `precio_aplicado_sin_iva`, `precio_aplicado_con_iva`, `fecha`, `estado`, `observaciones?`, `equipo` |
| `PAGO_APORTE` | `id` | - | `obra_id -> OBRA` | `monto_total`, `monto_remanente_fifo`, `fecha_pago`, `medio_pago`, `numero_recibo?`, `estado`, `observaciones?`, `equipo` |
| `IMPUTACION_APORTE` | `id` | - | `pago_aporte_id -> PAGO_APORTE`, `acopio_id? -> ACOPIO`, `entrega_id? -> ENTREGA` | `monto_imputado`, `fecha_precio_aplicado`, `precio_aplicado_sin_iva`, `precio_aplicado_con_iva`, `estado`, `creado_en` |
| `ENTREGA` | `id` | - | `obra_id -> OBRA` | `fecha_entrega`, `retirador_nombre`, `retirador_dni`, `estado`, `observaciones?`, `equipo` |
| `DETALLE_ENTREGA` | `id` | - | `entrega_id -> ENTREGA`, `acopio_id -> ACOPIO`, `producto_id -> PRODUCTO` | `cantidad`, `precio_aplicado_sin_iva`, `precio_aplicado_con_iva`, `estado` |
| `ENTREGA_DIRECTA` | `id` | - | `obra_id -> OBRA`, `entrega_id -> ENTREGA`, `producto_id -> PRODUCTO`, `acopio_origen_id? -> ACOPIO` | `cantidad`, `precio_aplicado_sin_iva`, `precio_aplicado_con_iva`, `origen`, `estado`, `creado_en` |
| `MOVIMIENTO` | `id` | - | `obra_id -> OBRA` | `tipo`, `ref_entidad`, `ref_id`, `monto?`, `detalle`, `observaciones?`, `fecha`, `estado`, `equipo` |
| `REGISTRO_CORRECCION` | `id` | - | `movimiento_id? -> MOVIMIENTO` | `entidad`, `entidad_id`, `accion`, `motivo`, `valor_anterior`, `valor_nuevo`, `fecha_hora`, `equipo` |
| `CONFIGURACION_NEGOCIO` | `id` (singleton `1`) | - | - | `nombre_comercial`, `direccion`, `telefono`, `cuit`, `email`, `carpeta_backups`, `frecuencia_backup`, `actualizado_en` |
| `REGISTRO_BACKUP` | `id` | - | - | `ruta_archivo`, `tamano_bytes`, `sha256`, `version_esquema`, `tipo`, `estado`, `detalle_error?`, `fecha_hora` |

> **Nota sobre `PRODUCTO.codigo`:** no se impone restricción `UNIQUE` global sobre `codigo` porque `LISTA0112.xlsx` contiene 16 códigos repetidos en rubros distintos; la unicidad recae en `id` autoincremental (`DEC-008`, `RN-016`).

---

## Reglas de integridad referencial y cardinalidades

1. **Cliente -> Obra (`1:N`):** un cliente puede tener cero o varias obras; no se permite eliminar físicamente un cliente con obras o movimientos asociados (`ON DELETE RESTRICT`).
2. **Obra -> Acopio / PagoAporte / Entrega / EntregaDirecta / Movimiento (`1:N`):** todas las operaciones económicas quedan vinculadas obligatoriamente a una obra (`ON DELETE RESTRICT`).
3. **Entrega -> DetalleEntrega (`1:N`) y EntregaDirecta (`0:N`):** una entrega puede contener ítems contra acopio, ítems directos/excedentes o ambos en una misma transacción.
4. **DetalleEntrega -> Acopio (`N:1`):** obligatorio; garantiza trazabilidad exacta de qué lote de acopio cubrió cada retiro.
5. **ImputacionAporte -> PagoAporte (`N:1`):** registra cada tramo FIFO consumido para permitir cálculo verificable y reversión exacta.
6. **Producto -> Operaciones históricas (`1:N`):** `ON DELETE RESTRICT`; nunca se elimina físicamente un producto referenciado.

---

## Documentos relacionados

- [Modelo de dominio](./domain-model.md)
- [Modelo físico de datos](./physical-data-model.md)
- [Integridad y consistencia](./data-integrity.md)
- [Matriz CRUD lógica](../02-use-cases/matrices/crud-logical-model.md)
