# Decisión GO / NO-GO · `F10.2B.3A.1`

> [!IMPORTANT]
> **Declaración explícita de alcance y autoría:**
> Esta evaluación es una **segunda revisión técnica realizada por Antigravity** debido a la indisponibilidad temporal de cuota en Codex. **No constituye una auditoría independiente mediante Codex.**

---

## 1. Decisión explícita

### **GO** *(Condicionado a los prerequisitos operativos previos a abrir `AUTORIZACION_PUNTUAL`)*

Dentro del alcance auditado de `F10.2B.3A.1`, el código fuente, los contratos OAuth/PKCE/scopes, el mediador de egreso `egress.cjs`, el aislamiento RBAC SQL `guard_v3.sql`, la custodia AES-256-GCM y el mecanismo de respaldo y rehidratación cifrados quedan en condiciones verificadas para proceder con `F10.2B.3B — Primera autorización OAuth real` cuando el propietario la autorice expresamente.

---

## 2. Verificación punto por punto de los criterios de cierre (Sección 24)

| Criterio obligatorio | Evaluación | Sustento empírico tras la última edición |
|---|---|---|
| **¿Existe incompatibilidad conocida con el contrato OAuth?** | **Resuelto (NO)** | `validateOAuthScopes` acepta `read`, `offline_access` y `write` opcional en cualquier orden (incluyendo `offline_access read write`), exige `refresh_token` y calcula `expires` dinámicamente con `expires_in`; `write` jamás habilita operaciones de escritura internas. |
| **¿El mediador permite operaciones no autorizadas?** | **Resuelto (NO)** | Únicamente `POST /oauth/token` (`authorization_code`, `client_id=1932960715884204`, `redirect_uri` exacto, 6 parámetros estrictos) y `GET /users/me` (con `Bearer` vinculado al `access_token` de la misma ventana, sin query string); bloquea `refresh_token`, `/orders`, `/messages`, hosts ajenos, IPs literales y redirecciones; `egress_mediator` bloqueado por SQL `42501`. |
| **¿Puede evadirse el presupuesto de llamadas?** | **Resuelto (NO)** | `consume_egress_call` usa `pg_advisory_xact_lock(22145)` y actualiza atómicamente `token_calls = 0 -> 1` y `me_calls = 0 -> 1`. Probado bajo concurrencia real en PostgreSQL (`b3a1synth`). Se documentan las ventanas residuales inherentes sin falso 2PC distribuido y la prohibición absoluta de reintentos automáticos. |
| **¿Existe exposición de secretos?** | **Resuelto (NO)** | AES-256-GCM con AAD completo; cero exposición en HTML/cookies/logs/errores; `error_description` nunca persistido ni mostrado; `api_audit_fallback` sanitizado probado ante caída de PostgreSQL sin fugas en `docker logs`. |
| **¿Pueden perderse tokens sin control o recuperación?** | **Resuelto (NO)** | `finish()` conserva `held` ante expiración de TTL / `CloseAuthWindow` en vuelo (manteniendo bloqueo ante `EmergencyStop`); `EgressDown` y `CloseAuthWindow` preservan custodia (`5\|10`); `Backup -> Verify -> Rehydrate` comprobados con descifrado completo y cero duplicación en `journal`. |
| **¿Existe revisión reproducible?** | **Cumplido (SÍ)** | Hashes SHA-256 verificados de los 32 archivos críticos, Git HEAD/checkpoint intacto y digest exacto de `lumaescommercial:2a` (`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`), `lumaaudit141:test` y `lumaaudit141-browser:test`. |
| **¿Existen defectos Críticos o Altos sin tratamiento?** | **Cumplido (NO)** | `F-C01` (42501 del rol `panel`) y `F-A01..F-A04` fueron corregidos, reconstruidos y probados íntegramente tras la última edición. |
| **¿Permanecen pruebas bloqueadas o no ejecutadas?** | **Cumplido (NO)** | 100 % ejecutadas después del último cambio: 777 Vitest (42 archivos), 79 escenarios lab, 14 escenarios Chromium, 13 comprobaciones POSIX, 10 bloques Docker Compose + RBAC + mTLS + backup/rehydrate, typecheck, lint y Prisma build. |

---

## 3. Prerequisitos obligatorios antes de declarar abierta la ventana real (`F10.2B.3B`)

Esta decisión **GO** exige estrictamente que el propietario ejecute en orden [guia-propietario-definitiva.md](guia-propietario-definitiva.md):
1. Verificar que `lumaescommercial:2a` corresponda a la revisión auditada (`sha256:e703a796...`), nunca desplegar OAuth sobre contenedores antiguos (`dce3dbb91591`).
2. Resolver o confirmar explícitamente `lumaescommercial_egresskey` (recomendado `docker volume rm lumaescommercial_egresskey` tras validar que sigue vacío y `Labels: null`).
3. Ejecutar `InstallClientSecret` (entrada privada), `AddEgress`, `EgressUp` y **recrear selectivamente `api` y `web`** (`--no-deps --force-recreate`) verificando que los tres contenedores corran `sha256:e703a796...` sin interrumpir `receiver`, `postgres`, `redis`, `proxy` ni `connector`.
4. Abrir `AUTORIZACION_PUNTUAL` solo al momento de la autorización humana, cerrar con `CloseAuthWindow` y `EgressDown`, verificar cero operaciones adicionales y respaldar cifradamente inmediatamente después.
