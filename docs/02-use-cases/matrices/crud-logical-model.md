# Matriz CRUD - Modelo Lógico de Datos

Relación entre los casos de uso usuario (`CUU-001` a `CUU-027`) y las entidades del [modelo lógico](../../04-domain-and-data/logical-data-model.md).

Convención: `C` crear, `R` leer, `U` actualizar, `D` eliminar, `-` sin interacción.

| # | Caso de uso | CLIENTE | OBRA | PRODUCTO | HISTORIAL_PRECIO | ACOPIO | PAGO_APORTE | IMPUTACION_APORTE | ENTREGA | DETALLE_ENTREGA | ENTREGA_DIRECTA | MOVIMIENTO | REGISTRO_CORRECCION | CONFIGURACION_NEGOCIO | REGISTRO_BACKUP |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | `CUU-001` Registrar cliente | `CR` | - | - | - | - | - | - | - | - | - | - | - | - | - |
| 2 | `CUU-002` Actualizar datos de cliente | `RU` | - | - | - | - | - | - | - | - | - | - | - | - | - |
| 3 | `CUU-003` Consultar clientes | `R` | `R` | - | - | - | - | - | - | - | - | - | - | - | - |
| 4 | `CUU-004` Registrar obra | `R` | `CR` | - | - | - | - | - | - | - | - | - | - | - | - |
| 5 | `CUU-005` Actualizar datos o estado de obra | `R` | `RU` | - | - | - | - | - | - | - | - | - | - | - | - |
| 6 | `CUU-006` Dar de baja o reactivar cliente | `RUD` | `R` | - | - | - | - | - | - | - | - | `R` | - | - | - |
| 7 | `CUU-007` Registrar acopio | `R` | `R` | `RU` | `C` | `CR` | `CR` | `C` | - | - | - | `C` | - | - | - |
| 8 | `CUU-008` Registrar pago o aporte | `R` | `R` | - | - | - | `CR` | - | - | - | - | `C` | - | - | - |
| 9 | `CUU-009` Registrar entrega de materiales | `R` | `R` | `R` | `R` | `RU` | `RU` | `C` | `CR` | `C` | `C` | `C` | - | - | - |
| 10 | `CUU-010` Consultar obra, acopios y saldos | `R` | `R` | `R` | - | `R` | `R` | `R` | `R` | `R` | `R` | `R` | - | - | - |
| 11 | `CUU-011` Consultar historial global de movimientos | `R` | `R` | `R` | - | `R` | `R` | - | `R` | `R` | `R` | `R` | - | - | - |
| 12 | `CUU-012` Consultar historial de entregas | `R` | `R` | `R` | - | - | - | - | `R` | `R` | `R` | - | - | - | - |
| 13 | `CUU-013` Generar comprobante PDF | `R` | `R` | `R` | - | `R` | `R` | `R` | `R` | `R` | `R` | `R` | - | `R` | - |
| 14 | `CUU-014` Preparar mensaje para WhatsApp | `R` | `R` | `R` | - | `R` | `R` | - | `R` | `R` | `R` | - | - | - | - |
| 15 | `CUU-015` Modificar operación / ajuste / devolución | - | `R` | `R` | - | `RU` | `RU` | `RU` | `RU` | `RU` | `RU` | `CRU` | `C` | - | - |
| 16 | `CUU-016` Anular operación registrada | - | `R` | - | - | `RU` | `RU` | `RU` | `RU` | `RU` | `RU` | `CRU` | `C` | - | - |
| 17 | `CUU-017` Revertir operación / cambio / devolución | - | `R` | `R` | - | `RU` | `RU` | `RU` | `RU` | `RU` | `RU` | `CRU` | `C` | - | - |
| 18 | `CUU-018` Consultar trazabilidad de correcciones | - | `R` | - | - | - | - | - | - | - | - | `R` | `R` | - | - |
| 19 | `CUU-019` Registrar producto | - | - | `CR` | `C` | - | - | - | - | - | - | - | - | - | - |
| 20 | `CUU-020` Actualizar producto o estado | - | - | `RU` | `C` | - | - | - | - | - | - | - | - | - | - |
| 21 | `CUU-021` Consultar catálogo e historial de precios | - | - | `R` | `R` | - | - | - | - | - | - | - | - | - | - |
| 22 | `CUU-022` Importar lista de precios desde Excel | - | - | `CRU` | `C` | - | - | - | - | - | - | - | - | - | - |
| 23 | `CUU-023` Ejecutar backup manual | - | - | - | - | - | - | - | - | - | - | - | - | `R` | `C` |
| 24 | `CUU-024` Configurar backups automáticos y carpeta | - | - | - | - | - | - | - | - | - | - | - | - | `RU` | - |
| 25 | `CUU-025` Consultar backups disponibles | - | - | - | - | - | - | - | - | - | - | - | - | `R` | `R` |
| 26 | `CUU-026` Restaurar datos desde backup | - | - | - | - | - | - | - | - | - | - | - | - | `R` | `CR` |
| 27 | `CUU-027` Configurar datos comerciales del negocio | - | - | - | - | - | - | - | - | - | - | - | - | `RU` | - |

## Análisis de consistencia

- **Correspondencia con el modelo de dominio:** 100% consistente (14 entidades lógicas alineadas 1:1 con las 14 entidades del dominio).
- **Entidades con integridad `ON DELETE RESTRICT`:** todas salvo `CLIENTE` en el caso particular sin relaciones (`CUU-006`).
- **Trazabilidad de correcciones y precios:** `HISTORIAL_PRECIO` y `REGISTRO_CORRECCION` son estrictamente `C`/`R`.
- **Observación menor:** `CONFIGURACION_NEGOCIO` no se crea desde UI sino durante la inicialización del servidor (singleton `id = 1`).
