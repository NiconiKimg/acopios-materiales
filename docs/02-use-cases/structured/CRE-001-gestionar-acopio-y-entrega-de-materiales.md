# CRE-001 - Gestionar acopio y entrega de materiales

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Resumen | Re-Estructurado | Sistema | Negra | Real | Semántica |

- **CUR origen:** [CUR-001](../summaries/CUR-001-gestionar-acopio-y-entrega-de-materiales.md)
- **Meta del caso de uso:** Administrar el ciclo completo de acopio, pagos, entregas de materiales, seguimiento de saldos y comunicación con el cliente para una obra en Pedemonte Materiales.
- **Actores:**
  - **Actor primario:** Operador.
  - **Otros:** Cliente, Retirador.
- **Precondiciones (de negocio):** El catálogo de productos y precios de referencia se encuentra disponible para operar.
- **Precondiciones (de sistema):** El sistema se encuentra operativo y conectado al servicio central.
- **Disparador:** Un cliente se acerca o comunica con el corralón para iniciar un acopio, realizar un pago o retirar materiales para una obra.

**Camino básico:**

1. El Operador busca al cliente y sus obras invocando `<CUU-003 Consultar clientes>`.
2. Cuando corresponde acopiar materiales, el Operador registra el acopio (y eventual pago asociado en la misma operación atómica) invocando `<CUU-007 Registrar acopio>`.
3. El Operador verifica el estado actualizado de la obra, acopios y saldos invocando `<CUU-010 Consultar obra, acopios y saldos>`.
4. Cuando se produce un retiro de materiales, el Operador registra la entrega invocando `<CUU-009 Registrar entrega de materiales>`.
5. El Operador genera el documento PDF correspondiente invocando `<CUU-013 Generar comprobante PDF>`.
6. El Operador prepara el mensaje para compartir con el cliente invocando `<CUU-014 Preparar mensaje para WhatsApp>`.
7. Se repiten los pasos 2 a 6 según los nuevos acopios, pagos o entregas parciales de la obra hasta completar los retiros.

**Caminos alternativos:**

- `1.a <durante> El cliente no existe en el sistema:`
  - `1.a.1` El Operador da de alta al cliente invocando `<CUU-001 Registrar cliente>`.
  - `1.a.2` El Operador registra la obra del cliente invocando `<CUU-004 Registrar obra>`.
  - `1.a.3` Continúa en el paso 2.
- `1.b <posterior> El cliente existe pero requiere registrar una nueva obra:`
  - `1.b.1` El Operador registra la nueva obra invocando `<CUU-004 Registrar obra>`.
  - `1.b.2` Continúa en el paso 2.
- `2.a <previo> El cliente realiza un pago o aporte sin registrar un acopio en el mismo momento:`
  - `2.a.1` El Operador registra el ingreso de dinero invocando `<CUU-008 Registrar pago o aporte>`.
  - `2.a.2` Continúa en el paso 3.
- `4.a <durante> El cliente retira materiales sin acopio previo:`
  - `4.a.1` Se resuelve dentro de `<CUU-009 Registrar entrega de materiales>` conforme a la regla definitiva de entregas directas (`DEC-016`, `DEC-017`).
- `4.b <posterior> Se necesita corregir una operación registrada por error de carga:`
  - `4.b.1` Según corresponda, el Operador invoca `<CUU-015 Modificar operación registrada>`, `<CUU-016 Anular operación registrada>` o `<CUU-017 Revertir operación registrada>`.
  - `4.b.2` Continúa en el paso 3 para verificar el saldo actualizado.

**Postcondiciones:**

- **Éxito:** Acopios, pagos, entregas, saldos y comprobantes de la obra quedan registrados de manera consistente y trazable.
- **Éxito alternativo:** Cliente u obra registrados durante el flujo, pagos independientes asentados, entregas directas procesadas o correcciones registradas con motivo e historial.
- **Fracaso:** No se producen modificaciones parciales ante cancelación o error.

**Glosario / Aclaraciones:**

- Este es el único caso de uso resumen estructurado (`CRE`) del proyecto y descompone exclusivamente a [CUR-001](../summaries/CUR-001-gestionar-acopio-y-entrega-de-materiales.md).
- Los casos de uso usuario restantes que no forman parte de la secuencia principal (mantenimiento independiente de clientes/obras, consultas globales, catálogo e importación Excel, trazabilidad de correcciones y backups/recuperación) se listan como `CUU` independientes o de soporte en el [catálogo de casos de uso](../README.md).
- Las decisiones comerciales abiertas vinculadas a los pasos de `CUU-007`, `CUU-008`, `CUU-009`, `CUU-010` y `CUU-015` a `CUU-017` se siguen en [decisions-and-open-issues.md](../../01-business/decisions-and-open-issues.md).

**Referencias:**
- Invocados en camino básico y alternativos: [CUU-001](../user/CUU-001-registrar-cliente.md), [CUU-003](../user/CUU-003-consultar-clientes.md), [CUU-004](../user/CUU-004-registrar-obra.md), [CUU-007](../user/CUU-007-registrar-acopio.md), [CUU-008](../user/CUU-008-registrar-pago-o-aporte.md), [CUU-009](../user/CUU-009-registrar-entrega-de-materiales.md), [CUU-010](../user/CUU-010-consultar-obra-acopios-y-saldos.md), [CUU-013](../user/CUU-013-generar-comprobante-pdf.md), [CUU-014](../user/CUU-014-preparar-mensaje-para-whatsapp.md), [CUU-015](../user/CUU-015-modificar-operacion-registrada.md), [CUU-016](../user/CUU-016-anular-operacion-registrada.md), [CUU-017](../user/CUU-017-revertir-operacion-registrada.md).
- Reglas relacionadas: `RN-001`, `RN-002`, `RN-003`, `RN-006` a `RN-023`.
