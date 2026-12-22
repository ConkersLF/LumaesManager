# Auditoría prioritaria de `EgressDown`

Se verificó [`scripts/commercial-control.ps1`](../../../../../scripts/commercial-control.ps1) (líneas `119-131` y `233-239`) junto con `admin.cjs drain-status` (`172-175`), evaluando todas las condiciones de bloqueo y la preservación del almacenamiento tras el bloqueo o tras una detención ordinaria.

## 1. Requisitos exigidos antes de detener y remover `egress`

Antes de ejecutar el bloque `switch ('EgressDown')`, el controlador ejecuta obligatoriamente:
1. Toma exclusiva del Mutex `Global\LumaesControl_<ProjectName>`.
2. Validación de paridad Compose (`Assert-ControlCompositionParity` e imagen exacta `lumaescommercial:3c-close-01`).
3. Lectura transaccional de `drain-status` en PostgreSQL comprobando `i.id === b.id`, `!i.stopped`, `i.mode === 'PREPARACION'` y resultado de `reconciliation(q, i)` sin operaciones `IN_FLIGHT`, `UNCERTAIN`, `ACTIVE` ni `UNRESOLVED`.

## 2. Casos de bloqueo verificados en laboratorio

| Condición de bloqueo probada | Salida acreditada | Contenedor `egress` y almacenamiento |
|---|---|---|
| Operación `exchanging` en curso (`26 s` / caída `api`) | `EGRESS_STOP_BLOCKED: CLOSED_PENDING_RECONCILIATION` (`rc != 0`) | Contenedor y volúmenes preservados intactos (`BLOCKED_IDS_UNCHANGED`) |
| Flujo en estado `uncertain` (`egress` caído o fallo de persistencia) | `EGRESS_STOP_BLOCKED: UNCERTAIN_REQUIRES_REVIEW` (`rc != 0`) | Contenedor detenido o preservado sin eliminar claves ni BD |
| Ventana con `token_calls=1` sin flujo asociado (`UNRESOLVED`) | `EGRESS_STOP_BLOCKED: UNCERTAIN_REQUIRES_REVIEW` (`rc != 0`) | Bloqueo estricto pese a existir `HELD` previos (`PRIOR_HELD_MASKED_UNCERTAIN_IN_OLD_QUERY`) |
| PostgreSQL inaccesible (`testdb-1` detenido) | `Error EAI_AGAIN` → `EGRESS_STOP_BLOCKED: SQL unavailable or admission not closed` (`rc != 0`) | Cero modificaciones al mediador ni volúmenes |
| Instalación tras `STOP` (`stopped=true`) | `EGRESS_STOP_BLOCKED: SQL unavailable or admission not closed` (`rc=1`, probado en `lc3probe01`) | Bloqueado sin remover contenedores ni volúmenes |
| Otro operador activo con el Mutex del proyecto | Excepción `ADMIN_TRANSITION_BUSY` (`Operators`) | Operación abortada inmediatamente |
| Configuración/imagen Compose incompatible | Excepción de paridad antes de ejecutar acciones Docker | Sin intervención sobre contenedores |

## 3. Detención ordinaria segura (`SAFE_STOP_OK`)

Solo cuando `drain-status` acredita `CLOSED_AND_RECONCILED` y código `0`, `EgressDown` ejecuta `stop egress` seguido de `rm -f egress`, eliminando el contenedor efímero del mediador mientras conserva intactos PostgreSQL, Redis, la custodia de tokens y el volumen de claves (`egresskey`).
