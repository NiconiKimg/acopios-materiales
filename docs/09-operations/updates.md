# Estrategia de Actualizaciones

> **Estado de implementación:** el cliente integra la verificación y la **instalación automática firmada en 1 clic** mediante `tauri-plugin-updater` (`minisign` + `windows.installMode: "passive"` + reinicio automático). Al consultar la existencia de versiones nuevas, revisa primero el servidor local (`http://<servidor>:<puerto>/updates/latest.json`) y, como respaldo cuando hay Internet, la API REST de GitHub (`https://api.github.com/repos/NiconiKimg/acopios-materiales/releases/latest`, compatible con CORS desde WebView2) para distinguir con precisión entre falta de conexión y ausencia de versiones más nuevas publicadas. Al instalar, `tauri-plugin-updater` descarga desde el servidor local o desde `releases/latest/download/latest.json` verificando la firma criptográfica antes de ejecutar el instalador.

Procedimiento propuesto para actualizar de forma sencilla, segura y repetible tanto la aplicación de escritorio (en las 3 PCs Windows) como el servicio central (en la PC servidor), sin exigir que el operador desinstale manualmente ni ingrese a GitHub ([DEC-022](../01-business/decisions-and-open-issues.md#dec-022---estrategia-de-actualización-automática-y-soporte-lan-offline)).

## Índice

- [Objetivo operativo](#objetivo-operativo)
- [Cómo consulta y aplica actualizaciones el cliente (Tauri v2)](#cómo-consulta-y-aplica-actualizaciones-el-cliente-tauri-v2)
- [Actualización coordinada en red local (Servidor y Clientes)](#actualización-coordinada-en-red-local-servidor-y-clientes)
- [Actualización en red local sin conexión a Internet](#actualización-en-red-local-sin-conexión-a-internet)
- [Respaldo previo y recuperación ante fallos](#respaldo-previo-y-recuperación-ante-fallos)
- [Referencias](#referencias)

---

## Objetivo operativo

- **Sin desinstalación manual:** el instalador Windows x64 (NSIS `.exe`) actualiza la versión existente *in-place* preservando configuración y datos.
- **Sin entrar a GitHub:** la aplicación consulta automáticamente si existe una versión nueva, la descarga y la instala tras confirmación del operador.
- **Sin bloquear el trabajo sin Internet:** la consulta de actualizaciones tiene timeout corto y falla de forma silenciosa cuando no hay conectividad externa.
- **Integridad garantizada:** ninguna migración de base de datos se ejecuta sin un backup verificado previo.

---

## Cómo consulta y aplica actualizaciones el cliente (Tauri v2)

Si se confirma **Tauri v2** ([DEC-013](../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo)), el mecanismo recomendado es el plugin oficial `tauri-plugin-updater` junto con `tauri-plugin-process`:

1. **Verificación automática y manual:**
   - Al iniciar la aplicación (en segundo plano, sin demorar la apertura) y desde un botón **"Buscar actualizaciones"** en Configuración, el cliente consulta el archivo estático `latest.json`.
   - En modo con Internet puntual, el endpoint apunta al último release público publicado en GitHub:
     `https://github.com/NiconiKimg/acopios-materiales/releases/latest/download/latest.json`
   - El timeout de red debe ser breve (propuesta inicial: 3 a 5 segundos) para que, si el corralón está sin Internet, la app siga operando sin demoras ni mensajes de error molestos.
2. **Verificación criptográfica obligatoria (`minisign`):**
   - Tauri v2 exige firma criptográfica mediante `minisign`. La clave pública (`.pub`) queda embebida en la configuración de la app y la clave privada se resguarda únicamente en GitHub Secrets al generar el release.
   - Cualquier paquete sin firma válida es rechazado automáticamente antes de instalarse.
3. **Instalación en un clic y reinicio automático:**
   - Cuando existe una versión superior, se muestra un aviso discreto con el número de versión y el resumen de cambios.
   - Al aceptar el operador, la app descarga el instalador NSIS (`.exe`), verifica su firma, ejecuta la actualización *in-place* sin desinstalar manualmente y reinicia la aplicación (`relaunch`).
   - **Consistencia de empaquetado:** utilizar siempre el mismo formato de instalador en Windows x64 (**NSIS `.exe`**) para evitar incompatibilidades entre versiones.

---

## Actualización coordinada en red local (Servidor y Clientes)

Como las 3 PCs comparten una única base de datos administrada por el servicio central en la PC servidor, el orden de actualización es importante cuando hay cambios de esquema o de API:

```mermaid
sequenceDiagram
    participant S as PC Servidor (Servicio Central)
    participant BD as Base de Datos + Backups
    participant C as PCs Cliente (2 puestos)

    Note over S,BD: 1. Actualizar primero el Servidor
    S->>BD: Backup automático previo + verificación integridad
    S->>S: Actualizar binario del servicio central
    S->>BD: Aplicar migraciones pendientes (transaccional)
    S->>S: Publicar /version (app_version, min_client_version)

    Note over S,C: 2. Actualizar los puestos Cliente
    C->>S: Consultar /version al iniciar
    alt Versión compatible con nueva release disponible
        C->>C: Aviso discreto -> Descarga -> Instala -> Reinicia
    else Versión inferior a min_client_version
        C->>C: Bloquea escrituras y solicita actualizar antes de operar
        C->>C: Descarga -> Instala -> Reinicia
    end
```

### Reglas de coordinación

1. **Primero el servidor, luego los clientes:** evita que un cliente nuevo envíe peticiones sobre un esquema o endpoint todavía inexistente en el servidor.
2. **Actualización del servicio central:** el instalador del servidor (o un actualizador asistido en la PC servidor) detiene el servicio de Windows de forma ordenada, ejecuta el backup previo, reemplaza el binario, aplica migraciones al arrancar y valida el endpoint `/health`.
3. **Guarda de compatibilidad:** si un cliente queda desactualizado tras un cambio `MAJOR` en el servidor, el propio cliente detecta `client_version < min_client_version`, impide escrituras potencialmente inconsistentes y muestra un botón directo para actualizarse.

---

## Actualización en red local sin conexión a Internet

Dado que el sistema funciona diariamente sin requerir Internet ([DEC-001](../01-business/decisions-and-open-issues.md#dec-001---operación-en-red-local-con-tres-equipos-windows)), se contemplan dos vías complementarias para mantener actualizada la instalación sin fricción:

1. **Conexión puntual a Internet:** si la PC servidor o los puestos tienen acceso a Internet al momento de actualizar, descargan directamente desde GitHub Releases usando `latest.json`.
2. **Distribución desde el servidor en red local (modo offline / LAN):**
   - El cliente Tauri puede configurarse con **múltiples endpoints** ordenados en `updater.endpoints` (o priorizando el servidor local en `http://<servidor>:<puerto>/updates/latest.json`).
   - Si el corralón no tiene Internet, basta con llevar el paquete firmado de la release (instalador `.exe`, `.sig` y `latest.json`) en un pendrive a la PC servidor y cargarlo desde la opción de actualización local.
   - Una vez actualizada la PC servidor, las otras 2 PCs detectan la actualización directamente desde el servidor por red local, verifican la misma firma `minisign` y se actualizan solas en un clic.

---

## Respaldo previo y recuperación ante fallos

Antes de aplicar cualquier actualización que modifique el servicio central o ejecute migraciones de base de datos:

1. **Backup automático obligatorio:** el servicio central genera un backup etiquetado como pre-actualización (por ejemplo `pre-update-v1.1.0-<timestamp>`) y verifica su integridad antes de iniciar migraciones (ver [backups-and-recovery.md](./backups-and-recovery.md)).
2. **Si falla una migración:** la migración aborta sin dejar el esquema a mitad de camino, el servicio conserva el backup pre-actualización y registra el error en el log local.
3. **Procedimiento de rollback:**
   - Detener el servicio central.
   - Restaurar el backup pre-actualización verificado.
   - Reinstalar la versión anterior del servicio (conservada en una carpeta local de respaldo de binarios o instalador previo).
   - Iniciar el servicio y confirmar respuesta correcta en `/health`.

---

## Referencias

| Fuente | Enlace | Fecha de consulta | Aplicabilidad |
| :--- | :--- | :---: | :--- |
| Tauri v2 Updater Plugin | https://v2.tauri.app/plugin/updater/ | 2026-12-21 | Auto-actualización, `latest.json`, `minisign`, múltiples endpoints |
| Tauri v2 Process Plugin | https://v2.tauri.app/plugin/process/ | 2026-12-21 | Reinicio automático tras instalar (`relaunch`) |
| Documentación interna de versionado | [versioning-and-git-workflow.md](../07-technical-standards/versioning-and-git-workflow.md) | - | Reglas de `SemVer`, compatibilidad y publicación de releases |
