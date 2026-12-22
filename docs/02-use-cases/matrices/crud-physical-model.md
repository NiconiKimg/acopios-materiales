# Matriz CRUD - Modelo Físico de Datos

Relación entre los casos de uso usuario (`CUU-001` a `CUU-027`) y las tablas del [modelo físico](../../04-domain-and-data/physical-data-model.md).

Convención: `C` crear (`INSERT`), `R` leer (`SELECT`), `U` actualizar (`UPDATE`), `D` eliminar (`DELETE`), `-` sin interacción.

| # | Caso de uso | `clientes` | `obras` | `productos` | `historial_precios` | `acopios` | `pagos_aportes` | `imputaciones_aportes` | `entregas` | `detalles_entrega` | `entregas_directas` | `movimientos` | `registros_correccion` | `configuracion_negocio` | `registros_backup` |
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

- **Correspondencia física:** las 14 tablas de `physical-data-model.md` tienen operaciones justificadas y alineadas con las matrices de dominio y lógica.
- **Única tabla con `DELETE` físico:** `clientes` en `CUU-006` (condicionado a no poseer filas en `obras` ni `movimientos`).
- **Tablas append-only (`C`/`R`):** `historial_precios`, `registros_correccion` y `registros_backup`.
- **Nota de migración:** `configuracion_negocio` (`id = 1`) se inserta durante la migración inicial `0001_inicial.sql` con los datos comerciales base de Pedemonte Materiales y la ruta de backups por defecto.
