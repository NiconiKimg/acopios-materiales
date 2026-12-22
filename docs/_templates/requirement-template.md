# Plantilla - Requisitos (`RF-XXX` y `RNF-XXX`)

Usar estas plantillas dentro de `docs/03-requirements/`.

---

## 1. Requerimiento Funcional (`RF-XXX`)

**Regla de redacción obligatoria:** `Verbo en infinitivo + objeto + complemento`. Expresar una única capacidad concreta del sistema por requisito.

### RF-XXX - [Verbo en infinitivo + objeto + complemento]

- **Descripción:** [Capacidades y alcance puntual del requisito en una o dos oraciones claras.]
- **Justificación:** [Necesidad real del negocio que motiva el requisito.]
- **Prioridad:** `Alta` | `Media` | `Baja`
- **Estado:** `OPEN` | `CLOSED` | `VALIDATED`
- **Reglas de negocio relacionadas:** [Identificadores `RN-XXX`.]
- **Casos de uso relacionados:** [Identificadores `CUR-XXX`, `CRE-XXX`, `CUU-XXX`.]
- **Criterios de aceptación:**
  - [Condición verificable 1.]
  - [Condición verificable 2.]

---

## 2. Requerimiento No Funcional (`RNF-XXX`)

Cada requerimiento no funcional debe ser verificable. Evitar afirmaciones vagas sin indicar cómo se medirá o comprobará. Si una métrica es una propuesta inicial, señalar su validación pendiente.

### RNF-XXX - [Nombre corto]

- **Categoría:** `Rendimiento` | `Usabilidad` | `Fiabilidad` | `Disponibilidad` | `Seguridad` | `Mantenibilidad` | `Compatibilidad` | `Instalación` | `Actualización` | `Recuperación` | `Accesibilidad` | `Integridad de datos`
- **Descripción:** [Requisito concreto.]
- **Criterio de verificación:** [Cómo se comprobará objetivamente en pruebas u operación.]
- **Prioridad:** `Alta` | `Media` | `Baja`
- **Estado:** `OPEN` | `CLOSED` | `VALIDATED`
- **Observaciones:** [Supuestos o métricas pendientes de validación.]
