# CUU-014 - Preparar mensaje para WhatsApp

**Dimensiones de clasificación:**

| Nivel | Estructura | Alcance | Caja | Instanciación | Interacción |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Usuario | Sin-Estructurar | Sistema | Negra | Real | Semántica |

- **Meta del caso de uso:** Abrir WhatsApp con un mensaje prearmado para enviar el resumen de estado de cuenta de una obra o el detalle de una entrega realizada, facilitando el adjunto manual del PDF.
- **Actor primario:** Operador.
- **Otros actores:** Cliente.
- **Precondiciones (de sistema):** La obra o entrega existe y el cliente tiene teléfono registrado.
- **Disparador:** El Operador selecciona "Enviar por WhatsApp" desde una obra o entrega.

**Camino básico:**

1. El Operador elige compartir resumen de estado de cuenta de obra o detalle de entrega realizada.
2. El sistema arma el mensaje con los datos actualizados (para entrega: título, fecha, obra, retirador y lista `• <PRODUCTO> x<CANTIDAD>`) y normaliza el número telefónico del cliente.
3. El sistema abre WhatsApp con el destinatario y el texto prearmado, permitiendo que el Operador revise, adjunte manualmente el PDF y envíe.

**Caminos alternativos:**

- `2.a <durante> El cliente no tiene teléfono cargado:`
  - `2.a.1` El sistema permite copiar el texto al portapapeles o ir a editar el teléfono del cliente.

**Postcondiciones (de sistema):**
- **Éxito:** WhatsApp abierto con el mensaje listo para revisión y envío manual.

**Diccionario de datos:**

| Paso | Tipo | Nombre | Significado / descripción |
| :--- | :---: | :--- | :--- |
| 1 | E | `solicitudWhatsApp` | `tipo_mensaje([RESUMEN_OBRA | ENTREGA]) + referencia_id` |
| 3 | S | `enlaceWhatsApp` | `telefono_normalizado + texto_prearmado` |

**Referencias:** `RN-023`, `RF-024`.
