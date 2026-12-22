# Matriz CRUD - Modelo de Dominio

Relación entre los casos de uso usuario (`CUU-001` a `CUU-027`) y las entidades del [modelo de dominio](../../04-domain-and-data/domain-model.md).

Convención: `C` crear, `R` leer, `U` actualizar, `D` eliminar, `-` sin interacción.

| # | Caso de uso | Cliente | Obra | Producto | HistorialPrecio | Acopio | PagoAporte | ImputacionAporte | Entrega | DetalleEntrega | EntregaDirecta | Movimiento | RegistroCorreccion | ConfiguracionNegocio | RegistroBackup |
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

- **Entidades con `C`, `R` completas:** todas las entidades del dominio tienen al menos un caso de uso que las crea y al menos uno que las consulta.
- **Entidades sin `U` ni `D` (inmutables por diseño):** `HistorialPrecio`, `RegistroCorreccion` y `RegistroBackup` son registros históricos de solo agregado (append-only); no admiten edición ni borrado por usuario.
- **Entidad con `D` condicional:** únicamente `Cliente` en `CUU-006` (borrado físico solo cuando no posee obras ni movimientos asociados, `RN-011`).
- **Singleton `ConfiguracionNegocio`:** se inicializa en el primer arranque del servidor y se actualiza mediante `CUU-024` y `CUU-027` (no requiere `C` ni `D` desde casos de uso).
- **Diferencias entre dominio y modelos lógico/físico:** ninguna entidad huérfana; correspondencia 1:1 documentada en las matrices lógica y física.
