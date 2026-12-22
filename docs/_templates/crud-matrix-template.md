# Plantilla - Matriz CRUD

Estructura de referencia adaptada del ejemplo de matriz CRUD analizado en la etapa inicial.

En `docs/02-use-cases/matrices/` se mantendrán tres matrices diferenciadas:

1. **Matriz CRUD del modelo de dominio** (`CUU-XXX` frente a clases/entidades del dominio).
2. **Matriz CRUD del modelo lógico** (`CUU-XXX` frente a entidades lógicas de datos).
3. **Matriz CRUD del modelo físico** (`CUU-XXX` frente a tablas físicas de la base de datos).

## Convención de operaciones

| Código | Operación |
| :---: | :--- |
| `C` | Create (crear) |
| `R` | Read (leer / consultar) |
| `U` | Update (actualizar / modificar) |
| `D` | Delete (eliminar) |
| `-` | Sin interacción |

Una celda puede combinar operaciones (por ejemplo `CR`, `RU`, `RD`).

## Formato de tabla

| # | Caso de uso | Entidad A | Entidad B | Entidad C |
| :---: | :--- | :---: | :---: | :---: |
| 1 | `CUU-001` [Nombre] | `CR` | `R` | `-` |
| 2 | `CUU-002` [Nombre] | `R` | `RU` | `C` |

## Análisis de consistencia

Al completar cada matriz, registrar:

- **Entidades sin operación `C`:** [Justificar o registrar como hallazgo.]
- **Entidades sin operación `R`:** [Justificar o registrar como hallazgo.]
- **Entidades modificables sin operación `U`:** [Justificar o registrar como hallazgo.]
- **Entidades eliminables sin operación `D`:** [Justificar o registrar como hallazgo.]
- **Casos de uso sin correspondencia en el modelo:** [Registrar como inconsistencia.]
- **Diferencias entre dominio, modelo lógico y modelo físico:** [Explicar explícitamente.]
