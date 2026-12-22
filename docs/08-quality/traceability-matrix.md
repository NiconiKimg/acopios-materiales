# Matriz de Trazabilidad Integral

Relación completa **`RN -> RF/RNF -> CUR/CRE/CUU -> Entidades -> TC`** para verificar cobertura de extremo a extremo de las 24 reglas de negocio de **Pedemonte Materiales**.

| `RN` | Regla de negocio (resumen) | `RF` / `RNF` | `CUR` / `CRE` / `CUU` | Entidades afectadas | `TC` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `RN-001` | Preservación del precio aplicado histórico | `RF-007`, `RF-010`, `RF-022`, `RNF-002` | `CUR-001`, `CRE-001`, `CUU-007`, `CUU-009`, `CUU-020`, `CUU-022` | `Acopio`, `DetalleEntrega`, `EntregaDirecta`, `Producto` | `TC-004`, `TC-016` |
| `RN-002` | Única fuente de verdad y atomicidad | `RF-007` a `RF-018`, `RNF-001`, `RNF-003` | `CUR-001`, `CRE-001`, `CUU-007` a `CUU-010`, `CUU-015` a `CUU-017`, `CUU-022` | Todas las entidades económicas | `TC-011`, `TC-012` |
| `RN-003` | Trazabilidad automática y motivo obligatorio | `RF-015` a `RF-019`, `RNF-007` | `CUR-001`, `CRE-001`, `CUU-015` a `CUU-018` | `Movimiento`, `RegistroCorreccion` | `TC-014`, `TC-015` |
| `RN-004` | Conservar productos ausentes en Excel | `RF-022` | `CUU-022` | `Producto` | `TC-016` |
| `RN-005` | Backup diario verificado y restauración segura | `RF-027`, `RF-028`, `RNF-011` | `CUU-023` a `CUU-026` | `ConfiguracionNegocio`, `RegistroBackup` | `TC-019` |
| `RN-006` | Saldos separados (acopios vs. entregas directas) | `RF-011`, `RF-012`, `RF-013`, `RNF-004` | `CUR-001`, `CRE-001`, `CUU-007` a `CUU-011` | `Acopio`, `PagoAporte`, `ImputacionAporte`, `EntregaDirecta` | `TC-006`, `TC-010`, `TC-013` |
| `RN-007` | Modalidad mixta de acopio y congelamiento | `RF-007`, `RF-008` | `CUR-001`, `CRE-001`, `CUU-007`, `CUU-008` | `Acopio`, `PagoAporte` | `TC-004`, `TC-008` |
| `RN-008` | Consumo FIFO por tramos de aporte | `RF-009`, `RNF-002` | `CUR-001`, `CRE-001`, `CUU-007`, `CUU-008`, `CUU-009` | `PagoAporte`, `ImputacionAporte`, `HistorialPrecio` | `TC-006` |
| `RN-009` | Entregas directas en cuenta separada | `RF-011`, `RF-012`, `RF-014` | `CUR-001`, `CRE-001`, `CUU-009`, `CUU-010`, `CUU-012` | `Entrega`, `EntregaDirecta`, `Movimiento` | `TC-010` |
| `RN-010` | Retiros que exceden cantidad acopiada | `RF-010`, `RF-011`, `RNF-018` | `CUR-001`, `CRE-001`, `CUU-009`, `CUU-010` | `Acopio`, `DetalleEntrega`, `EntregaDirecta` | `TC-009`, `TC-010` |
| `RN-011` | Baja física/lógica y reactivación de clientes | `RF-002`, `RF-004` | `CUU-003`, `CUU-006` | `Cliente`, `Obra`, `Movimiento` | `TC-002` |
| `RN-012` | Unicidad de DNI/CUIT del cliente | `RF-001`, `RF-003` | `CUR-001`, `CRE-001`, `CUU-001`, `CUU-002` | `Cliente` | `TC-001` |
| `RN-013` | Acopio mayor al saldo con advertencia | `RF-007`, `RNF-018` | `CUR-001`, `CRE-001`, `CUU-007` | `Acopio`, `PagoAporte` | `TC-007` |
| `RN-014` | Actualización opcional catálogo desde acopio | `RF-007`, `RNF-001` | `CUR-001`, `CRE-001`, `CUU-007`, `CUU-020` | `Producto`, `HistorialPrecio`, `Acopio` | `TC-011`, `TC-017` |
| `RN-015` | Precios s/IVA y c/IVA en decimal exacto y lista única | `RF-020`, `RF-021`, `RF-022`, `RNF-002` | `CUU-007`, `CUU-009`, `CUU-013`, `CUU-019` a `CUU-022` | `Producto`, `HistorialPrecio`, `Acopio`, `DetalleEntrega`, `EntregaDirecta` | `TC-004`, `TC-016` |
| `RN-016` | ID autoincremental y duplicados Excel manuales | `RF-020`, `RF-021`, `RF-022`, `RNF-004`, `RNF-016` | `CUU-019` a `CUU-022` | `Producto`, `HistorialPrecio` | `TC-016` |
| `RN-017` | Importación completa e ítems comodín `\$0,01` | `RF-020`, `RF-022`, `RF-007` | `CUU-007`, `CUU-009`, `CUU-019`, `CUU-022` | `Producto`, `Acopio`, `EntregaDirecta` | `TC-016` |
| `RN-018` | Datos obligatorios clientes, obras, pagos y retiradores | `RF-001`, `RF-003`, `RF-005`, `RF-008`, `RF-010` | `CUR-001`, `CRE-001`, `CUU-001`, `CUU-004`, `CUU-008`, `CUU-009` | `Cliente`, `Obra`, `PagoAporte`, `Entrega` | `TC-001`, `TC-003`, `TC-008`, `TC-009` |
| `RN-019` | Descuentos porcentuales y precios especiales | `RF-007`, `RF-010`, `RNF-002` | `CUR-001`, `CRE-001`, `CUU-007`, `CUU-009` | `Acopio`, `DetalleEntrega`, `EntregaDirecta` | `TC-005` |
| `RN-020` | Cambios/devoluciones al precio de acopio | `RF-017`, `RNF-001` | `CUR-001`, `CRE-001`, `CUU-015`, `CUU-017` | `Acopio`, `Movimiento`, `RegistroCorreccion` | `TC-015` |
| `RN-021` | Ajustes manuales con motivo obligatorio | `RF-018`, `RNF-007` | `CUR-001`, `CRE-001`, `CUU-015`, `CUU-018` | `Acopio`, `Movimiento`, `RegistroCorreccion` | `TC-015` |
| `RN-022` | Edición y anulación trazables | `RF-015`, `RF-016`, `RNF-001`, `RNF-007` | `CUR-001`, `CRE-001`, `CUU-015` a `CUU-018` | `Acopio`, `PagoAporte`, `Entrega`, `Movimiento`, `RegistroCorreccion` | `TC-014` |
| `RN-023` | 4 PDFs, mensajes WhatsApp y Excel cliente | `RF-023`, `RF-024`, `RF-025`, `RNF-016` | `CUR-001`, `CRE-001`, `CUU-010`, `CUU-013`, `CUU-014` | `Cliente`, `Obra`, `Acopio`, `PagoAporte`, `Entrega`, `ConfiguracionNegocio` | `TC-018` |
| `RN-024` | Configuración editable negocio y carpeta backup | `RF-023`, `RF-026`, `RF-027` | `CUU-013`, `CUU-023`, `CUU-024`, `CUU-027` | `ConfiguracionNegocio`, `RegistroBackup` | `TC-018`, `TC-019` |

## Cobertura transversal de `RNF` sin `RN` comercial exclusiva

| `RNF` | Verificación principal | `TC` |
| :--- | :--- | :--- |
| `RNF-005` (Operación offline), `RNF-008` (Instalación), `RNF-013` (Windows 10/11), `RNF-015` (Arranque < 2 s), `RNF-017` (Servicio continuo) | Checklist de aceptación operativa en las 3 PCs Windows | Aceptación |
| `RNF-006` (Modo claro `#c5171a`, UX simple) | Revisión visual y de mensajes | `TC-018` + Aceptación |
| `RNF-009` (Actualización firmada), `RNF-010` (Compatibilidad), `RNF-020` (Seguridad Tauri/minisign) | Prueba de actualización y rechazo sin firma | `TC-020` |
| `RNF-012` (Mantenibilidad/CI), `RNF-014` (Latencia p95 < 300 ms), `RNF-019` (Aislamiento LAN / SQL parametrizado) | `ci.yml` + benchmarks + pruebas de integración | `TC-012`, `TC-013` |
