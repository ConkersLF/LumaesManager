# Revisión de seguridad e higiene previa al checkpoint

Auditoria ejecutada mediante `security-audit-staging.ps1` y verificación directa de `.gitignore` / índice antes de ejecutar `git commit`.

## 1. Inspección de archivos candidatos (`129/129` aprobados)

| Área revisada | Verificación ejecutada | Hallazgos / Secretos reales |
|---|---|---|
| `infrastructure/commercial/` (`15` archivos) | Revisión de expresiones sensibles, sufijos prohibidos y configuración | **`0`** (`Client Secret`, llaves AES/PKCE y certs reales ausentes; se generan en volumen cerrado al provisionar) |
| `infrastructure/docker/compose.commercial*.yaml` (`3` archivos) | Inspección de puertos, redes `internal: true`, secretos `/run/secrets:ro` y `ML_MODE: PREPARACION` | **`0`** (`ports` vacío, sin `FRONTEND_TEST` ni claves embebidas) |
| `scripts/b2-trial.cjs` y `scripts/commercial-*` (`8` archivos) | Revisión de lectura por `Read-Host -AsSecureString`, `ZeroFreeBSTR` y exclusión de secretos en CLI | **`0`** (usan únicamente entrada segura interactiva o datos efímeros sintéticos) |
| `apps/api/test/commercial-environment.test.ts` y `apps/web/lib/ml-integration*` (`3`) | Inspección de valores de prueba (`TOP_CLIENT_SECRET`, `SECRET_AT_999`, UUIDs ficticios) | **`0` credenciales reales** |
| `docs/auditoria/f10-2b-*` (`97` archivos `.md`) | Escaneo de encabezados de llaves privadas, sobres cifrados, credenciales de túnel, tokens OAuth de proveedor y correos personales | **`0`** (`SECRET_HITS=0`) |

## 2. Verificación de exclusiones en [`.gitignore`](file:///D:/Desarrollo/LumaesManager/.gitignore)

Se comprobó mediante `git check-ignore -v` que el repositorio excluye efectivamente material sensible e intercambios binarios:
- `.local/` (p. ej. `.local/lumaf12local/private.env` ignorado).
- `.env` y `.env.testing` ignorados.
- `docs/auditoria/intercambio/*.zip` ignorado.
- `backups/*.box`, `*.pem`, `*.key`, `*.sqlite` ignorados (`lumaescommercial_*` además ni siquiera tiene volúmenes creados todavía).

## 3. Política de egreso e integración cerrada confirmada

- `ML_MODE=PREPARACION` fijo en [compose.commercial.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.yaml); `egress.cjs` y `server.cjs` bloquean todo OAuth/egreso real en `PREPARACION` y `DESHABILITADO`.
- Ningún entorno del propietario (`rem.lumaes.store`, `Guacamole`, `lumaf12local`, `lumaes-manager`, `lumaui102`, `lumareg102`) fue alterado (`ACTIVE_CONTAINERS=27`).
