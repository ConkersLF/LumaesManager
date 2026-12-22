# Validación SQL en vivo de la instalación (`Sección 15`)

Con `lumaescommercial-postgres-1` en estado `healthy`, se ejecutaron únicamente consultas `SELECT` no destructivas y saneadas contra la base `quarantine` (autenticando internamente con `/run/bootstrap/pass` dentro del contenedor sin imprimir credenciales ni identificadores completos).

## 1. Esquema, funciones y roles efectivos

- **Tablas existentes (`7`):** `api_audit`, `flows`, `installation`, `journal`, `notices`, `panel_sessions`, `permissions`.
- **`auth_windows` (`AddEgress` / `guard_v3.sql`):** **`false` (inexistente)** — acorde con una instalación previa al aprovisionamiento de Egress.
- **Funciones existentes (`2`):** `preserve`, `record_change` (`consume_egress_call` todavía ausente).
- **Roles PostgreSQL (`6`):** `archive`, `audit`, `commercial_ddl`, `intake`, `oauth`, `panel` (`egress_mediator` todavía ausente).

## 2. Estado de la instalación y registros saneados

| Campo / Tabla | Valor observado en vivo | Observación |
|---|---|---|
| `installation.version` | `1` | Vigente |
| `installation.id` | `45479dba-669b-4ac0-a07d-3f20087cf137` | Identidad preservada |
| `installation.app` | `1932960715884204` | Lumaes Manager |
| `installation.lab` | `f` (`false`) | Entorno comercial |
| `installation.mode` | `'PREPARACION'` | Cerrado, sin ventana puntual |
| `installation.generation` | `1` | Generación inicial |
| `installation.stopped` | `f` (`false`) | Sin `STOP` |
| `installation.vault_kid` | `'k1'` | Llave activa |
| `installation.checksum` | `37Uij2VTEub9Q8B4bmC82v2AZZcF7Ynn2Fktvb6InPM` | Coincide exacto con `hash(schema + guard)` de `:3c-close-01` |
| `installation.seller` | Longitud `16`, terminación `4204` *(enmascarado)* | Pendiente confirmación privada del propietario |
| `flows` | `0` filas (`with_tokens=0`, `with_scope=0`) | Sin custodia ni operaciones en vuelo |
| `notices` / `permissions` / `journal` / `api_audit` | `0` / `0` / `0` / `0` | Limpio, sin registros sintéticos ni reconstrucciones artificiales |
| `panel_sessions` | `1` total / `1` activa | Sesión administrativa existente del `20-dic` |

No se detectaron tokens inesperados, ventanas activas ni divergencia generacional.
