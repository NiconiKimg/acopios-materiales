# Principios del Proyecto - Pedemonte Materiales

## Índice

- [Principios rectores](#principios-rectores)
- [Jerarquía de prioridades](#jerarquía-de-prioridades)
- [Control de alcance y prevención de sobreingeniería](#control-de-alcance-y-prevención-de-sobreingeniería)
- [Reglas de trabajo documental](#reglas-de-trabajo-documental)
- [Documentos relacionados](#documentos-relacionados)

---

## Principios rectores

### 1. Simplicidad

No incorporar complejidad sin una necesidad concreta y comprobada. Ante dos soluciones técnicamente válidas que satisfacen los requisitos, preferir la más sencilla de comprender, utilizar, probar y mantener.

Simplicidad en la experiencia de uso no significa improvisación técnica: el sistema debe ser simple para quien lo opera y riguroso en su diseño interno.

### 2. Consistencia

Cada dato relevante debe tener una **única fuente de verdad**.

- Las reglas de negocio y los cálculos económicos viven centralizados en un único lugar.
- Los saldos, movimientos, precios y entregas deben resultar coherentes en todas las vistas y documentos generados.
- Las operaciones que modifican datos relacionados se ejecutan de forma transaccional y atómica para impedir estados parciales.

### 3. Trazabilidad

Las operaciones económicas y comerciales deben poder reconstruirse con claridad.

- Conservar el historial de operaciones, modificaciones, anulaciones, reversiones y motivos de corrección.
- Preservar los precios efectivamente aplicados en cada operación histórica frente a actualizaciones posteriores del catálogo.
- Definir de manera explícita y diferenciada cuándo corresponde editar, archivar/desactivar, anular, revertir o eliminar un registro según su impacto histórico.

### 4. Calidad progresiva

El diseño y el desarrollo avanzan de manera incremental. Cada funcionalidad debe poder comprenderse, implementarse y probarse de forma independiente, manteniendo relaciones claras y trazables con el resto del dominio.

---

## Jerarquía de prioridades

Cuando dos alternativas entren en tensión, la resolución se guía por el siguiente orden (definido en [VIS-001](./vision.md#prioridades-fundamentales)):

1. Confiabilidad y consistencia de los datos.
2. Facilidad de uso.
3. Claridad y simplicidad de la interfaz.
4. Correcto funcionamiento de las reglas de negocio.
5. Facilidad de instalación y actualización.
6. Buen rendimiento.
7. Facilidad de mantenimiento y evolución.
8. Calidad de arquitectura y código.

**Criterio práctico:** Una mejora de rendimiento o elegancia arquitectónica nunca debe sacrificar la confiabilidad de los datos ni volver confusa la operación diaria.

---

## Control de alcance y prevención de sobreingeniería

Antes de incorporar una funcionalidad, capa, patrón de diseño, herramienta o dependencia técnica, responder estas seis preguntas:

1. ¿Qué problema real de Pedemonte Materiales resuelve?
2. ¿Es necesario en esta etapa?
3. ¿Existe una solución más sencilla que cumpla el mismo objetivo?
4. ¿Qué costo de mantenimiento agrega?
5. ¿Facilita realmente las pruebas y la verificación?
6. ¿Mejora la experiencia de usuario o la confiabilidad de los datos?

Si la propuesta no justifica un valor claro frente a estas preguntas, no se incorpora.

---

## Reglas de trabajo documental

- **Documentar lo que se va a construir:** La documentación describe exclusivamente las capacidades y decisiones que forman parte del proyecto actual ([DEC-005](../01-business/decisions-and-open-issues.md#dec-005---criterio-de-alcance-documental-positivo)).
- **No inventar reglas comerciales:** Todo comportamiento aún no confirmado se registra como cuestión `OPEN`.
- **Explicitar el estado de cada decisión:** Distinguir siempre entre `OPEN`, `CLOSED` (adoptada, pendiente de validación) y `VALIDATED` (aprobada expresamente por el responsable).
- **Registrar contradicciones:** Cuando dos fuentes discrepen, documentar la discrepancia como cuestión `OPEN` en lugar de resolverla silenciosamente.
- **Documentación proporcional:** Cada documento cumple una responsabilidad concreta y mantiene la extensión que el tema realmente requiere.

---

## Documentos relacionados

- [Visión del proyecto](./vision.md)
- [Alcance del proyecto](./scope.md)
- [Decisiones y cuestiones abiertas](../01-business/decisions-and-open-issues.md)
