# Catálogo y Organización de Casos de Uso

Organización de los casos de uso de **Pedemonte Materiales** según [DEC-020](../01-business/decisions-and-open-issues.md#dec-020---estructura-de-casos-de-uso-con-único-cur-y-único-cre) y las plantillas de [use-case-template.md](../_templates/use-case-template.md).

## Índice

- [Criterio de organización](#criterio-de-organización)
- [Flujo principal (`CUR-001` y `CRE-001`)](#flujo-principal-cur-001-y-cre-001)
- [Casos de uso usuario invocados desde `CRE-001`](#casos-de-uso-usuario-invocados-desde-cre-001)
- [Casos de uso usuario independientes o de soporte](#casos-de-uso-usuario-independientes-o-de-soporte)
- [Matrices CRUD](#matrices-crud)
- [Documentos relacionados](#documentos-relacionados)

---

## Criterio de organización

1. **Un único `CUR` (`CUR-001`):** representa el flujo principal de extremo a extremo de Pedemonte Materiales.
2. **Un único `CRE` (`CRE-001`):** descompone exclusivamente `CUR-001` en una secuencia estructurada de invocaciones a casos de uso usuario (`CUU`).
3. **Casos de uso usuario (`CUU-001` a `CUU-027`):** todos redactados, divididos entre los invocados desde `CRE-001` y los independientes/de soporte.

---

## Flujo principal (`CUR-001` y `CRE-001`)

| Nivel | ID | Nombre | Estado |
| :--- | :--- | :--- | :--- |
| Resumen | [CUR-001](./summaries/CUR-001-gestionar-acopio-y-entrega-de-materiales.md) | Gestionar acopio y entrega de materiales | Redactado |
| Resumen estructurado | [CRE-001](./structured/CRE-001-gestionar-acopio-y-entrega-de-materiales.md) | Gestionar acopio y entrega de materiales | Redactado |

---

## Casos de uso usuario invocados desde `CRE-001`

| ID | Nombre | Ubicación en `CRE-001` | Estado |
| :--- | :--- | :--- | :--- |
| `CUU-001` | [Registrar cliente](./user/CUU-001-registrar-cliente.md) | Camino alternativo `1.a` | Redactado |
| `CUU-003` | [Consultar clientes](./user/CUU-003-consultar-clientes.md) | Camino básico paso 1 | Redactado |
| `CUU-004` | [Registrar obra](./user/CUU-004-registrar-obra.md) | Caminos alternativos `1.a`, `1.b` | Redactado |
| `CUU-007` | [Registrar acopio](./user/CUU-007-registrar-acopio.md) | Camino básico paso 2 | Redactado |
| `CUU-008` | [Registrar pago o aporte](./user/CUU-008-registrar-pago-o-aporte.md) | Camino alternativo `2.a` | Redactado |
| `CUU-009` | [Registrar entrega de materiales](./user/CUU-009-registrar-entrega-de-materiales.md) | Camino básico paso 4 / alt. `4.a` | Redactado |
| `CUU-010` | [Consultar obra, acopios y saldos](./user/CUU-010-consultar-obra-acopios-y-saldos.md) | Camino básico paso 3 | Redactado |
| `CUU-013` | [Generar comprobante PDF](./user/CUU-013-generar-comprobante-pdf.md) | Camino básico paso 5 | Redactado |
| `CUU-014` | [Preparar mensaje para WhatsApp](./user/CUU-014-preparar-mensaje-para-whatsapp.md) | Camino básico paso 6 | Redactado |
| `CUU-015` | [Modificar operación registrada o ajuste manual](./user/CUU-015-modificar-operacion-registrada.md) | Camino alternativo `4.b` | Redactado |
| `CUU-016` | [Anular operación registrada](./user/CUU-016-anular-operacion-registrada.md) | Camino alternativo `4.b` | Redactado |
| `CUU-017` | [Revertir operación o cambio/devolución](./user/CUU-017-revertir-operacion-registrada.md) | Camino alternativo `4.b` | Redactado |

---

## Casos de uso usuario independientes o de soporte

### Mantenimiento de clientes y obras

| ID | Nombre | Relaciones | Estado |
| :--- | :--- | :--- | :--- |
| `CUU-002` | [Actualizar datos de cliente](./user/CUU-002-actualizar-datos-de-cliente.md) | Complementa `CUU-001` y `CUU-003` | Redactado |
| `CUU-005` | [Actualizar datos o estado de obra](./user/CUU-005-actualizar-datos-o-estado-de-obra.md) | Complementa `CUU-004` y `CUU-010` | Redactado |
| `CUU-006` | [Dar de baja o reactivar cliente](./user/CUU-006-dar-de-baja-o-reactivar-cliente.md) | Complementa `CUU-003` | Redactado |

### Consultas globales y trazabilidad

| ID | Nombre | Relaciones | Estado |
| :--- | :--- | :--- | :--- |
| `CUU-011` | [Consultar historial global de movimientos](./user/CUU-011-consultar-historial-global-de-movimientos.md) | Relacionado con `CUU-010` | Redactado |
| `CUU-012` | [Consultar historial de entregas](./user/CUU-012-consultar-historial-de-entregas.md) | Relacionado con `CUU-009` y `CUU-013` | Redactado |
| `CUU-018` | [Consultar trazabilidad de correcciones](./user/CUU-018-consultar-trazabilidad-de-correcciones.md) | Relacionado con `CUU-015` a `CUU-017` | Redactado |

### Catálogo y listas de precios

| ID | Nombre | Relaciones | Estado |
| :--- | :--- | :--- | :--- |
| `CUU-019` | [Registrar producto](./user/CUU-019-registrar-producto.md) | Relacionado con `CUU-021` | Redactado |
| `CUU-020` | [Actualizar producto o estado](./user/CUU-020-actualizar-producto-o-estado.md) | Relacionado con `CUU-021` | Redactado |
| `CUU-021` | [Consultar catálogo e historial de precios](./user/CUU-021-consultar-catalogo-e-historial-de-precios.md) | Previo a `CUU-007` y `CUU-009` | Redactado |
| `CUU-022` | [Importar lista de precios desde Excel](./user/CUU-022-importar-lista-de-precios.md) | Actualiza catálogo e historial | Redactado |

### Backups, recuperación y configuración del negocio

| ID | Nombre | Relaciones | Estado |
| :--- | :--- | :--- | :--- |
| `CUU-023` | [Ejecutar backup manual](./user/CUU-023-ejecutar-backup-manual.md) | Relacionado con `CUU-025` | Redactado |
| `CUU-024` | [Configurar backups automáticos y carpeta destino](./user/CUU-024-configurar-backups-automaticos.md) | Relacionado con `CUU-023` | Redactado |
| `CUU-025` | [Consultar backups disponibles](./user/CUU-025-consultar-backups-disponibles.md) | Previo a `CUU-026` | Redactado |
| `CUU-026` | [Restaurar datos desde backup](./user/CUU-026-restaurar-datos-desde-backup.md) | Usa resultado de `CUU-025` | Redactado |
| `CUU-027` | [Configurar datos comerciales del negocio](./user/CUU-027-configurar-datos-comerciales-del-negocio.md) | Utilizado por `CUU-013` | Redactado |

---

## Matrices CRUD

- [Matriz CRUD - Modelo de dominio](./matrices/crud-domain-model.md)
- [Matriz CRUD - Modelo lógico](./matrices/crud-logical-model.md)
- [Matriz CRUD - Modelo físico](./matrices/crud-physical-model.md)

---

## Documentos relacionados

- [Procesos del negocio e inventario](../01-business/business-processes.md)
- [Reglas de negocio](../01-business/business-rules.md)
- [Decisiones y cuestiones abiertas](../01-business/decisions-and-open-issues.md)
- [Plantilla de casos de uso](../_templates/use-case-template.md)
