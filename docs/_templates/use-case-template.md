# Plantilla - Casos de Uso (`CUR`, `CRE`, `CUU`)

Plantillas adaptadas a partir de los documentos de ejemplo de referencia analizados en la etapa inicial, sin prefijos académicos ni historiales manuales de versiones.

Incluir únicamente las secciones que aporten valor al caso concreto.

---

## 1. CUR - Caso de Uso Resumen (`CUR-XXX`)

### CUR-XXX - [Nombre del proceso]

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Resumen | Sin Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** [Resultado de negocio que persigue el proceso.]
- **Actores:**
  - **Actor primario:** [Actor principal.]
  - **Otros:** [Otros actores involucrados, si corresponde.]
- **Precondiciones (de negocio):** [Condiciones del negocio requeridas antes de iniciar.]
- **Precondiciones (de sistema):** [Estado requerido en el sistema antes de iniciar.]
- **Disparador:** [Evento que da inicio al proceso.]

**Camino básico:**

1. [Paso narrativo general entre actor y sistema, sin detalles de interfaz ni invocaciones a CUU.]
2. [Paso narrativo general.]

**Caminos alternativos:**

- `N.a <previo|durante|posterior> [Condición]:`
  - `N.a.1` [Secuencia alternativa.]

**Postcondiciones:**

- **Éxito:** [Estado final cuando el proceso termina por camino básico.]
- **Éxito alternativo:** [Estado final cuando termina por un camino alternativo exitoso.]
- **Fracaso:** [Estado final cuando no se concreta.]

**Glosario / Aclaraciones:** [Términos específicos o notas relevantes del proceso.]

**Referencias:** `CRE-XXX`, `RN-XXX`.

---

## 2. CRE - Caso de Uso Resumen Estructurado (`CRE-XXX`)

### CRE-XXX - [Nombre del proceso estructurado]

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Resumen | Re-Estructurado | Sistema | Negra | Real | Semántica |

- **CUR origen:** `CUR-XXX`
- **Meta del caso de uso:** [Meta del flujo estructurado.]
- **Actores:**
  - **Actor primario:** [Actor principal.]
  - **Otros:** [Otros actores involucrados, si corresponde.]
- **Precondiciones (de negocio):** [Condiciones del negocio.]
- **Precondiciones (de sistema):** [Condiciones del sistema.]
- **Disparador:** [Evento que inicia el proceso.]

**Camino básico:**

1. [Condición o momento.] [Actor] [acción] invocando `<CUU-XXX Nombre>`.
2. [Condición o momento.] [Actor] [acción] invocando `<CUU-XXX Nombre>`.

**Caminos alternativos:**

- `N.a <previo|durante|posterior> [Condición]:`
  - `N.a.1` [Actor] [acción] invocando `<CUU-XXX Nombre>`.

**Postcondiciones:**

- **Éxito:** [Resultado exitoso.]
- **Éxito alternativo:** [Resultados exitosos alternativos.]
- **Fracaso:** [Resultado ante fracaso o cancelación.]

**Glosario / Aclaraciones:** [Notas y supuestos transversales.]

**Referencias:** `CUU-XXX`, `RN-XXX`.

---

## 3. CUU - Caso de Uso Usuario (`CUU-XXX`)

### CUU-XXX - [Verbo + objeto]

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** [Objetivo concreto del actor.]
- **Actor primario:** [Actor que ejecuta el caso de uso.]
- **Otros actores:** [Si corresponde.]
- **Precondiciones (de negocio):** [Condiciones del dominio.]
- **Precondiciones (de sistema):** [Estado previo del sistema.]
- **Disparador:** [Evento o acción que inicia la interacción.]

**Camino básico:**

1. [Interacción del actor y respuesta verificable del sistema.]
2. [Siguiente paso.]

**Caminos alternativos:**

- `N.a <previo|durante|posterior> [Condición]:`
  - `N.a.1` [Respuesta del sistema o paso alternativo.]

**Postcondiciones (de sistema):**

- **Éxito:** [Cambios persistidos o estado observable.]
- **Éxito alternativo:** [Cambios por caminos alternativos exitosos.]
- **Fracaso:** [Estado resultante en caso de error o cancelación.]

**Postcondiciones (de negocio):**

- **Éxito:** [Resultado válido para el negocio.]
- **Éxito alternativo:** [Resultado alternativo válido.]
- **Fracaso:** [Resultado de negocio ante no concreción.]

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `[nombre_entrada]` | `[estructura o elementos de entrada]` |
| 1 | S | `[nombre_salida]` | `[estructura o mensaje de salida]` |

*(Tipos: `E` = entrada del actor al sistema, `S` = salida del sistema al actor.)*

**Estructura de datos:**

Notación: `campo1 + campo2` (secuencia), `[a | b]` (selección exclusiva), `(campo)` (opcional), `1{item}n` (repetición).

```text
datos_entidad(e) = campo1 + campo2 + (campo_opcional)
```

**Elementos de datos:**

- `mensaje_exito`: [Descripción del mensaje de confirmación.]
- `mensaje_error`: [Descripción del mensaje de error o validación.]

**Aclaraciones:** [Notas puntuales que eviten ambigüedades.]

**Referencias:** `RN-XXX`, `RF-XXX`, `RNF-XXX`.
