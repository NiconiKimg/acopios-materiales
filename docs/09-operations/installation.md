# Estrategia de Instalación en Red Local

Guía propuesta para instalar y configurar el sistema en las **3 computadoras Windows** de Pedemonte Materiales con la menor intervención técnica posible ([DEC-001](../01-business/decisions-and-open-issues.md#dec-001---operación-en-red-local-con-tres-equipos-windows), [DEC-002](../01-business/decisions-and-open-issues.md#dec-002---servicio-central-y-base-de-datos-centralizada), [DEC-023](../01-business/decisions-and-open-issues.md#dec-023---separación-de-servidor-y-cliente-en-un-mismo-cargo-workspace)).

> **Dependencia técnica:** Los detalles específicos del motor de base de datos (SQLite gestionado exclusivamente por `pedemonte-server` frente a PostgreSQL local) se cerrarán al resolver [DEC-013](../01-business/decisions-and-open-issues.md#dec-013---selección-del-stack-tecnológico-definitivo).

## Índice

- [Topología con servidor y cliente compilados en la misma release](#topología-con-servidor-y-cliente-compilados-en-la-misma-release)
- [Instalación en la PC Principal (Servidor + Puesto local)](#instalación-en-la-pc-principal-servidor--puesto-local)
- [Instalación en las PCs Cliente](#instalación-en-las-pcs-cliente)
- [Configuración de red local](#configuración-de-red-local)
- [Verificación posterior a la instalación](#verificación-posterior-a-la-instalación)

---

## Topología con servidor y cliente compilados en la misma release

Según la propuesta [ADR-001](../05-architecture/decisions/ADR-001-arquitectura-servidor-cliente-workspace.md), cada GitHub Release `vX.Y.Z` publica **dos artefactos** generados desde el mismo Cargo Workspace:

1. `pedemonte-server` (servicio HTTP/JSON sin interfaz, instalado únicamente en la PC Principal).
2. `Pedemonte Materiales Setup.exe` (aplicación cliente Tauri liviana, instalada en las 3 PCs).

```mermaid
flowchart LR
    subgraph PC1["PC 1 - Principal (Windows)"]
        C1["App Cliente"] -->|127.0.0.1| S["pedemonte-server (Windows Service)"]
        S --> DB[("Base de Datos Única")]
        S --> BKP["Backups diarios (ruta configurable)"]
    end
    subgraph PC2["PC 2 - Cliente (Windows)"]
        C2["App Cliente"]
    end
    subgraph PC3["PC 3 - Cliente (Windows)"]
        C3["App Cliente"]
    end

    C2 -->|HTTP/JSON LAN| S
    C3 -->|HTTP/JSON LAN| S
```

---

## Instalación en la PC Principal (Servidor + Puesto local)

1. Instalar **`pedemonte-server`**:
   - Registra el servicio en Windows con inicio automático (`Automatic`) y reinicio ante fallos.
   - Inicializa automáticamente la carpeta de datos (`%ProgramData%\PedemonteMateriales\`), crea la base de datos y aplica las migraciones iniciales.
   - Agrega la regla de firewall de Windows (perfil **Privado**) únicamente para el puerto local del servicio.
2. Instalar **`Pedemonte Materiales Setup.exe`** (app cliente) y apuntarla a `http://127.0.0.1:<puerto>`.
3. Desde **Configuración**, verificar o ajustar los datos del negocio para los PDFs y elegir la **carpeta destino de backups** ([RN-024](../01-business/business-rules.md#rn-024---configuración-editable-del-negocio-y-carpeta-de-backups)).

---

## Instalación en las PCs Cliente

1. Ejecutar **`Pedemonte Materiales Setup.exe`** en PC 2 y PC 3 (instalador liviano sin dependencias de base de datos ni de servidor).
2. En el primer inicio, ingresar la dirección de la PC Principal (nombre de equipo Windows o IP local fija, ej. `http://192.168.1.10:<puerto>`).
3. Presionar **"Probar conexión"** para verificar `/health` y compatibilidad de versión.
4. Guardar la configuración localmente y comenzar a operar.

---

## Configuración de red local

- **Dirección estable de la PC Principal:** asignar una **reserva DHCP por MAC** en el router del local (o IP fija local), o utilizar su nombre de host en red local (`http://<nombre-pc>:<puerto>`).
- **Perfil de red en Windows:** configurar la red del local como **Red privada** en las 3 computadoras para que la regla de firewall local permita la comunicación sin bloqueos.
- **Sin exposición a Internet:** el servicio escucha exclusivamente en la red local; no requiere abrir puertos en el router hacia el exterior.

---

## Verificación posterior a la instalación

- [ ] Al reiniciar la PC Principal, `pedemonte-server` inicia automáticamente y responde en `/health`.
- [ ] PC 2 y PC 3 operan correctamente aunque la ventana cliente esté cerrada en PC 1.
- [ ] Un registro creado desde PC 2 es visible inmediatamente desde PC 1 y PC 3.
- [ ] Se genera y valida correctamente un primer backup manual en la carpeta configurada.
- [ ] La operación sin conexión a Internet funciona con normalidad en los 3 equipos.
