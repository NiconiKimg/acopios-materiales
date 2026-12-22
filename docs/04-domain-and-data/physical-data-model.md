# Modelo Físico de Datos - Pedemonte Materiales

Materialización de referencia del [modelo lógico](./logical-data-model.md) como SQL ilustrativo orientado a **SQLite en modo WAL** gestionado exclusivamente por `pedemonte-server`. *(Las decisiones definitivas del motor siguen en [DEC-013](../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo); se anotan equivalencias para PostgreSQL).*

## Índice

- [Convenciones de tipos exactos](#convenciones-de-tipos-exactos)
- [Esquema SQL ilustrativo](#esquema-sql-ilustrativo)
- [Índices optimizados](#índices-optimizados)
- [Estrategia de borrado y migraciones](#estrategia-de-borrado-y-migraciones)
- [Documentos relacionados](#documentos-relacionados)

---

## Convenciones de tipos exactos

| Dato | SQLite (propuesta) | Equivalente PostgreSQL | Justificación |
| :--- | :--- | :--- | :--- |
| Importes monetarios (`sin_iva`, `con_iva`, `monto`) | `INTEGER` en **centavos** (`150000` = `\$1.500,00`) | `BIGINT` en centavos o `NUMERIC(14,2)` | Evita errores de punto flotante binario (`RNF-002`). |
| Cantidades de materiales | `INTEGER` en **milésimas** (`1500` = `1,500`) | `NUMERIC(14,3)` | Permite cantidades fraccionarias exactas (ej. `0,5` bolsón). |
| Porcentaje de descuento | `INTEGER` en **centésimas de %** (`1250` = `12,50%`) | `NUMERIC(5,2)` | Precisión exacta sin `FLOAT`. |
| Fechas y horas | `TEXT` ISO-8601 UTC (`YYYY-MM-DDTHH:MM:SSZ`) | `TIMESTAMPTZ` | Ordenamiento lexicográfico exacto y portable. |
| Flags booleanos | `INTEGER` (`0` / `1`) con `CHECK` | `BOOLEAN` | Restricción explícita de dominio. |

Pragmas obligatorios en SQLite al abrir la conexión en `pedemonte-server`:

```sql
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;
PRAGMA synchronous = NORMAL;
```

---

## Esquema SQL ilustrativo

```sql
CREATE TABLE clientes (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_razon_social TEXT    NOT NULL,
    apellido            TEXT,
    dni_cuit            TEXT    NOT NULL UNIQUE,
    telefono            TEXT    NOT NULL,
    apodo               TEXT,
    observaciones       TEXT,
    activo              INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    creado_en           TEXT    NOT NULL,
    actualizado_en      TEXT    NOT NULL
);

CREATE TABLE obras (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id      INTEGER NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
    nombre          TEXT    NOT NULL,
    direccion       TEXT    NOT NULL,
    observaciones   TEXT,
    estado          TEXT    NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'FINALIZADA', 'INACTIVA')),
    creado_en       TEXT    NOT NULL,
    actualizado_en  TEXT    NOT NULL
);

CREATE TABLE productos (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo              TEXT    NOT NULL,
    descripcion         TEXT    NOT NULL,
    categoria           TEXT,
    precio_sin_iva_cts  INTEGER NOT NULL CHECK (precio_sin_iva_cts >= 0),
    precio_con_iva_cts  INTEGER NOT NULL CHECK (precio_con_iva_cts >= 0),
    activo              INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    actualizado_en      TEXT    NOT NULL
);

CREATE TABLE historial_precios (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id         INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    precio_sin_iva_cts  INTEGER NOT NULL CHECK (precio_sin_iva_cts >= 0),
    precio_con_iva_cts  INTEGER NOT NULL CHECK (precio_con_iva_cts >= 0),
    vigente_desde       TEXT    NOT NULL,
    origen              TEXT    NOT NULL CHECK (origen IN ('ALTA', 'EDICION', 'IMPORTACION', 'ACOPIO'))
);

CREATE TABLE acopios (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    obra_id                 INTEGER NOT NULL REFERENCES obras(id) ON DELETE RESTRICT,
    producto_id             INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    cantidad_comprometida_m INTEGER NOT NULL CHECK (cantidad_comprometida_m > 0),
    cantidad_entregada_m    INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_entregada_m >= 0),
    precio_ref_sin_iva_cts  INTEGER NOT NULL CHECK (precio_ref_sin_iva_cts >= 0),
    precio_ref_con_iva_cts  INTEGER NOT NULL CHECK (precio_ref_con_iva_cts >= 0),
    descuento_bps           INTEGER NOT NULL DEFAULT 0 CHECK (descuento_bps >= 0 AND descuento_bps <= 10000),
    precio_apl_sin_iva_cts  INTEGER NOT NULL CHECK (precio_apl_sin_iva_cts >= 0),
    precio_apl_con_iva_cts  INTEGER NOT NULL CHECK (precio_apl_con_iva_cts >= 0),
    fecha                   TEXT    NOT NULL,
    estado                  TEXT    NOT NULL DEFAULT 'VIGENTE' CHECK (estado IN ('VIGENTE', 'COMPLETADO', 'ANULADO')),
    observaciones           TEXT,
    equipo                  TEXT    NOT NULL
);

CREATE TABLE pagos_aportes (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    obra_id                 INTEGER NOT NULL REFERENCES obras(id) ON DELETE RESTRICT,
    monto_total_cts         INTEGER NOT NULL CHECK (monto_total_cts > 0),
    monto_remanente_cts     INTEGER NOT NULL CHECK (monto_remanente_cts >= 0 AND monto_remanente_cts <= monto_total_cts),
    fecha_pago              TEXT    NOT NULL,
    medio_pago              TEXT    NOT NULL CHECK (medio_pago IN ('EFECTIVO', 'TRANSFERENCIA', 'CHEQUE', 'TARJETA')),
    numero_recibo           TEXT,
    estado                  TEXT    NOT NULL DEFAULT 'CONFIRMADO' CHECK (estado IN ('CONFIRMADO', 'ANULADO', 'REVERTIDO')),
    observaciones           TEXT,
    equipo                  TEXT    NOT NULL
);

CREATE TABLE entregas (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    obra_id          INTEGER NOT NULL REFERENCES obras(id) ON DELETE RESTRICT,
    fecha_entrega    TEXT    NOT NULL,
    retirador_nombre TEXT    NOT NULL,
    retirador_dni    TEXT    NOT NULL,
    estado           TEXT    NOT NULL DEFAULT 'CONFIRMADO' CHECK (estado IN ('CONFIRMADO', 'ANULADO', 'REVERTIDO')),
    observaciones    TEXT,
    equipo           TEXT    NOT NULL
);

CREATE TABLE detalles_entrega (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    entrega_id              INTEGER NOT NULL REFERENCES entregas(id) ON DELETE RESTRICT,
    acopio_id               INTEGER NOT NULL REFERENCES acopios(id) ON DELETE RESTRICT,
    producto_id             INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    cantidad_m              INTEGER NOT NULL CHECK (cantidad_m > 0),
    precio_apl_sin_iva_cts  INTEGER NOT NULL CHECK (precio_apl_sin_iva_cts >= 0),
    precio_apl_con_iva_cts  INTEGER NOT NULL CHECK (precio_apl_con_iva_cts >= 0),
    estado                  TEXT    NOT NULL DEFAULT 'CONFIRMADO' CHECK (estado IN ('CONFIRMADO', 'ANULADO', 'REVERTIDO'))
);

CREATE TABLE entregas_directas (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    obra_id                 INTEGER NOT NULL REFERENCES obras(id) ON DELETE RESTRICT,
    entrega_id              INTEGER NOT NULL REFERENCES entregas(id) ON DELETE RESTRICT,
    producto_id             INTEGER NOT NULL REFERENCES productos(id) ON DELETE RESTRICT,
    acopio_origen_id        INTEGER REFERENCES acopios(id) ON DELETE RESTRICT,
    cantidad_m              INTEGER NOT NULL CHECK (cantidad_m > 0),
    precio_apl_sin_iva_cts  INTEGER NOT NULL CHECK (precio_apl_sin_iva_cts >= 0),
    precio_apl_con_iva_cts  INTEGER NOT NULL CHECK (precio_apl_con_iva_cts >= 0),
    origen                  TEXT    NOT NULL CHECK (origen IN ('SIN_ACOPIO', 'EXCEDENTE')),
    estado                  TEXT    NOT NULL DEFAULT 'CONFIRMADO' CHECK (estado IN ('CONFIRMADO', 'ANULADO', 'REVERTIDO')),
    creado_en               TEXT    NOT NULL
);

CREATE TABLE imputaciones_aportes (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    pago_aporte_id          INTEGER NOT NULL REFERENCES pagos_aportes(id) ON DELETE RESTRICT,
    acopio_id               INTEGER REFERENCES acopios(id) ON DELETE RESTRICT,
    entrega_id              INTEGER REFERENCES entregas(id) ON DELETE RESTRICT,
    monto_imputado_cts      INTEGER NOT NULL CHECK (monto_imputado_cts > 0),
    fecha_precio_aplicado   TEXT    NOT NULL,
    precio_apl_sin_iva_cts  INTEGER NOT NULL CHECK (precio_apl_sin_iva_cts >= 0),
    precio_apl_con_iva_cts  INTEGER NOT NULL CHECK (precio_apl_con_iva_cts >= 0),
    estado                  TEXT    NOT NULL DEFAULT 'ACTIVA' CHECK (estado IN ('ACTIVA', 'REVERTIDA')),
    creado_en               TEXT    NOT NULL
);

CREATE TABLE movimientos (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    obra_id         INTEGER NOT NULL REFERENCES obras(id) ON DELETE RESTRICT,
    tipo            TEXT    NOT NULL CHECK (tipo IN ('ACOPIO', 'PAGO', 'ENTREGA', 'ENTREGA_DIRECTA', 'DEVOLUCION', 'CAMBIO', 'AJUSTE', 'ANULACION', 'REVERSION')),
    ref_entidad     TEXT    NOT NULL,
    ref_id          INTEGER NOT NULL,
    monto_cts       INTEGER,
    detalle         TEXT    NOT NULL,
    observaciones   TEXT,
    fecha           TEXT    NOT NULL,
    estado          TEXT    NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'ANULADO', 'REVERTIDO')),
    equipo          TEXT    NOT NULL
);

CREATE TABLE registros_correccion (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    movimiento_id   INTEGER REFERENCES movimientos(id) ON DELETE RESTRICT,
    entidad         TEXT    NOT NULL,
    entidad_id      INTEGER NOT NULL,
    accion          TEXT    NOT NULL CHECK (accion IN ('EDICION', 'ANULACION', 'REVERSION', 'AJUSTE', 'DEVOLUCION', 'CAMBIO')),
    motivo          TEXT    NOT NULL CHECK (length(trim(motivo)) > 0),
    valor_anterior  TEXT    NOT NULL,
    valor_nuevo     TEXT    NOT NULL,
    fecha_hora      TEXT    NOT NULL,
    equipo          TEXT    NOT NULL
);

CREATE TABLE configuracion_negocio (
    id                INTEGER PRIMARY KEY CHECK (id = 1),
    nombre_comercial  TEXT NOT NULL,
    direccion         TEXT NOT NULL,
    telefono          TEXT NOT NULL,
    cuit              TEXT NOT NULL,
    email             TEXT NOT NULL,
    carpeta_backups   TEXT NOT NULL,
    frecuencia_backup TEXT NOT NULL DEFAULT 'DIARIA',
    actualizado_en    TEXT NOT NULL
);

CREATE TABLE registros_backup (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    ruta_archivo     TEXT    NOT NULL,
    tamano_bytes     INTEGER NOT NULL CHECK (tamano_bytes >= 0),
    sha256           TEXT    NOT NULL,
    version_esquema  TEXT    NOT NULL,
    tipo             TEXT    NOT NULL CHECK (tipo IN ('AUTOMATICO_DIARIO', 'PRE_UPDATE', 'PRE_RESTORE', 'MANUAL')),
    estado           TEXT    NOT NULL CHECK (estado IN ('OK', 'ERROR')),
    detalle_error    TEXT,
    fecha_hora       TEXT    NOT NULL
);
```

---

## Índices optimizados

```sql
CREATE INDEX idx_clientes_activo_apellido ON clientes(activo, apellido, nombre_razon_social);
CREATE INDEX idx_obras_cliente            ON obras(cliente_id, estado);

CREATE INDEX idx_productos_codigo         ON productos(codigo);
CREATE INDEX idx_productos_descripcion    ON productos(descripcion);
CREATE INDEX idx_productos_categoria      ON productos(categoria, activo);
CREATE INDEX idx_hist_precios_prod_fecha  ON historial_precios(producto_id, vigente_desde DESC);

CREATE INDEX idx_acopios_obra_estado      ON acopios(obra_id, estado, fecha DESC);
CREATE INDEX idx_acopios_producto         ON acopios(producto_id);

CREATE INDEX idx_pagos_obra_fifo          ON pagos_aportes(obra_id, estado, fecha_pago ASC, id ASC);
CREATE INDEX idx_imputaciones_pago        ON imputaciones_aportes(pago_aporte_id, estado);

CREATE INDEX idx_entregas_obra_fecha      ON entregas(obra_id, fecha_entrega DESC);
CREATE INDEX idx_det_entrega_acopio       ON detalles_entrega(acopio_id, estado);
CREATE INDEX idx_ent_directas_obra        ON entregas_directas(obra_id, estado, creado_en DESC);

CREATE INDEX idx_movimientos_obra_fecha   ON movimientos(obra_id, fecha DESC, id DESC);
CREATE INDEX idx_movimientos_tipo_fecha   ON movimientos(tipo, fecha DESC);
CREATE INDEX idx_correcciones_entidad     ON registros_correccion(entidad, entidad_id, fecha_hora DESC);
```

---

## Estrategia de borrado y migraciones

- **Borrado físico:** únicamente permitido en `clientes` sin obras ni movimientos asociados (`RN-011`). Todas las demás tablas aplican `ON DELETE RESTRICT`.
- **Migraciones versionadas:** scripts SQL numerados (`0001_inicial.sql`, `0002_...sql`) embebidos en el binario `pedemonte-server` (por ejemplo con `sqlx::migrate!`), ejecutados transaccionalmente en el arranque **siempre después de generar un backup `PRE_UPDATE` verificado** ([updates.md](../09-operations/updates.md)).

---

## Documentos relacionados

- [Modelo de dominio](./domain-model.md)
- [Modelo lógico de datos](./logical-data-model.md)
- [Integridad y consistencia](./data-integrity.md)
- [Matriz CRUD física](../02-use-cases/matrices/crud-physical-model.md)
