# Inventario exacto de archivos del checkpoint `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`

El commit `d663daf` registra exactamente **`129` archivos** (`5` modificados rastreados + `124` nuevos seleccionados explícitamente sin `git add .`), alcanzando **`1,269` archivos versionados** en el árbol `63a0f9552b0d13a8f459d89bc6a62f5c1dae65dd`.

## 1. Resumen cuantitativo por grupo

| Grupo / Directorio | Estado Git | Cantidad |
|---|---|---:|
| Raíz y documentación operativa (`CHANGELOG.md`, `docs/HANDOFF.md`, `docs/PROJECT_STATUS.md`) | `M` | `3` |
| Adaptador y pruebas UI OAuth ([ml-integration.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.ts), [ml-integration.test.ts](file:///D:/Desarrollo/LumaesManager/apps/web/lib/ml-integration.test.ts)) | `M` | `2` |
| Nueva suite Vitest comercial ([commercial-environment.test.ts](file:///D:/Desarrollo/LumaesManager/apps/api/test/commercial-environment.test.ts)) | `A` | `1` |
| Runtime, SQL, proxy, egreso, OAuth, receptor y túnel en `infrastructure/commercial/` | `A` | `15` |
| Manifiestos Compose en `infrastructure/docker/compose.commercial*.yaml` | `A` | `3` |
| Scripts privados de inventario, aprovisionamiento, respaldo, control, cuotas y ensayos en `scripts/` | `A` | `8` |
| Auditoría `F10.2B.2` (`docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/`) | `A` | `22` |
| Auditoría `F10.2B.2A` (`docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/`) | `A` | `33` |
| Auditoría `F10.2B.2A.1` (`docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/`) | `A` | `20` |
| Auditoría `F10.2B.2B` (`docs/auditoria/f10-2b-2b-publicacion-controlada/`) | `A` | `22` |
| **Total commit `d663daf`** | **`5 M + 124 A`** | **`129`** |

## 2. Detalle completo de archivos de código, infraestructura y scripts (`32`)

- **Modificados (`5`):** `CHANGELOG.md`, `docs/HANDOFF.md`, `docs/PROJECT_STATUS.md`, `apps/web/lib/ml-integration.ts`, `apps/web/lib/ml-integration.test.ts`.
- **Prueba Vitest nueva (`1`):** `apps/api/test/commercial-environment.test.ts` (`11` tests).
- **`infrastructure/commercial/` (`15`):** `Dockerfile`, `admin.cjs`, `common.cjs`, `egress.cjs`, `guard.sql`, `guard_v2.sql`, `healthcheck.cjs`, `oauth.cjs`, `operator.py`, `private.yaml`, `provision.cjs`, `receiver.cjs`, `schema.sql`, `server.cjs`, `tunnel.yml`.
- **`infrastructure/docker/` (`3`):** `compose.commercial.yaml`, `compose.commercial.windows.yaml`, `compose.commercial.tunnel.yaml`.
- **`scripts/` (`8`):** `b2-trial.cjs`, `commercial-backup.ps1`, `commercial-control.ps1`, `commercial-host-inventory.ps1`, `commercial-provision.ps1`, `commercial-quota-test.ps1`, `commercial-quota-test.sql`, `commercial-trial.cjs`.

## 3. Documentación de auditoría incorporada (`97`)

- `docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/` (`22` archivos `.md`).
- `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/` (`33` archivos `.md`).
- `docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/` (`20` archivos `.md`).
- `docs/auditoria/f10-2b-2b-publicacion-controlada/` (`22` archivos `.md`).
- *Excluidos explícitamente por `.gitignore` y seguridad:* `.local/*`, `.env`, `.env.testing` y `docs/auditoria/intercambio/*.zip`.
