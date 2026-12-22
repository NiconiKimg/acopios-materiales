# CUR-001 - Gestionar acopio y entrega de materiales

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Resumen | Sin Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Administrar el ciclo completo de acopio, pagos, entregas de materiales, seguimiento de saldos y comunicación con el cliente para una obra en Pedemonte Materiales.
- **Actores:**
  - **Actor primario:** Operador.
  - **Otros:** Cliente, Retirador (titular o tercero autorizado que retira físicamente los materiales).
- **Precondiciones (de negocio):** El catálogo de productos y precios de referencia se encuentra disponible para operar.
- **Precondiciones (de sistema):** El sistema se encuentra operativo y conectado al servicio central.
- **Disparador:** Un cliente se acerca o comunica con el corralón para iniciar un acopio, realizar un pago o retirar materiales para una obra.

**Camino básico:**

1. El Operador consulta si el cliente ya se encuentra registrado. El sistema muestra la ficha del cliente y sus obras asociadas.
2. El Operador registra el acopio de materiales para la obra seleccionada (y, cuando corresponde, el pago o aporte realizado en el mismo acto). El sistema valida, preserva el precio aplicado de cada material y registra la operación de forma atómica actualizando el saldo.
3. El Operador consulta el estado de la obra, sus acopios y su saldo actualizado. El sistema informa la situación consolidada desde la única fuente de verdad.
4. Cuando el cliente o un retirador autorizado retira materiales, el Operador registra la entrega indicando los materiales, cantidades y datos de quien retira. El sistema registra la entrega de forma atómica vinculándola con los acopios correspondientes y actualizando cantidades pendientes y saldos.
5. El Operador emite el comprobante PDF de la entrega o del estado de cuenta. El sistema genera el documento listo para imprimir o adjuntar.
6. El Operador solicita preparar el mensaje para WhatsApp del cliente. El sistema abre WhatsApp con el mensaje prearmado para su envío y adjunto manual del PDF.
7. Los pasos 2 a 6 se repiten tantas veces como pagos, nuevos acopios o entregas parciales se realicen sobre la obra hasta completar los retiros.

**Caminos alternativos:**

- `1.a <durante> El cliente no se encuentra registrado:`
  - `1.a.1` El Operador registra los datos del nuevo cliente. El sistema lo valida y almacena en estado activo. Continúa en el paso 1.b.
- `1.b <posterior> El cliente no tiene registrada la obra correspondiente:`
  - `1.b.1` El Operador registra la nueva obra vinculada al cliente. El sistema la valida y almacena. Continúa en el paso 2.
- `2.a <previo> El cliente realiza un pago o aporte de dinero sin definir acopio de materiales en ese momento:`
  - `2.a.1` El Operador registra únicamente el pago o aporte a cuenta de la obra. El sistema actualiza el saldo de forma atómica. Continúa en el paso 3.
- `4.a <durante> El cliente retira materiales que no cuentan con un acopio previo:`
  - `4.a.1` El Operador registra la entrega directa conforme a la política contable y de precio vigente. El sistema actualiza el saldo e historial según dicha política.
- `4.b <posterior> Se detecta un error en una operación registrada (acopio, pago o entrega):`
  - `4.b.1` El Operador solicita modificar, anular o revertir la operación indicando el motivo. El sistema aplica la corrección de manera trazable y actualiza consistentemente saldos y cantidades pendientes.

**Postcondiciones:**

- **Éxito:** Los acopios, pagos y entregas de la obra quedan registrados de manera consistente y atómica, con trazabilidad completa, saldos actualizados y comprobantes disponibles para el cliente.
- **Éxito alternativo:** Cliente u obra dados de alta durante el flujo, aportes registrados sin acopio inmediato, entregas directas tratadas según la política aprobada o correcciones aplicadas conservando su historial.
- **Fracaso:** Ante cancelación, validaciones incumplidas o fallos técnicos, no se aplican modificaciones parciales sobre la base de datos.

**Glosario / Aclaraciones:**

- Este es el único caso de uso resumen (`CUR`) del proyecto y cubre el flujo principal de extremo a extremo de Pedemonte Materiales.
- Permanecen abiertas las definiciones comerciales sobre criterio de precios e IVA ([DEC-011](../../01-business/decisions-and-open-issues.md#dec-011---criterio-de-precios-e-iva-en-operaciones)), reglas económicas detalladas ([DEC-012](../../01-business/decisions-and-open-issues.md#dec-012---definición-de-reglas-de-negocio-concretas-de-operaciones-económicas)), entregas directas y retiros excedidos ([DEC-016](../../01-business/decisions-and-open-issues.md#dec-016---modelado-contable-de-entregas-directas-y-retiros-excedidos)), fecha congelada FIFO ([DEC-017](../../01-business/decisions-and-open-issues.md#dec-017---formalización-del-consumo-fifo-por-tramos-de-aporte)) y retiradores/propagación de precios ([DEC-019](../../01-business/decisions-and-open-issues.md#dec-019---gestión-de-retiradores-y-propagación-de-precios-desde-acopio)).
- La administración del catálogo, importación de listas de precios, mantenimiento independiente de clientes/obras, consultas globales y backups se documentan como casos de uso usuario (`CUU`) independientes o de soporte en el [catálogo de casos de uso](../README.md).

**Referencias:** [CRE-001](../structured/CRE-001-gestionar-acopio-y-entrega-de-materiales.md), `RN-001`, `RN-002`, `RN-003`, `RN-006` a `RN-014`, `RN-018`.
