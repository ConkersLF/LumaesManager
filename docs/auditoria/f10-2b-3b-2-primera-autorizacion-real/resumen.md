# F10.2B.3B.2 · Resumen ejecutivo (Actividad DETENIDA por incidente `scope_invalid`)

**Fecha:** 2026-12-17 / 2026-12-18 UTC  
**Estado de cierre (Sección 30):** **NO CONCLUIDA / DETENIDA DE FORMA SEGURA EN `PREPARACION`.**  
**Checkpoint conservado:** `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`)  
**Workspace:** `D:\Desarrollo\LumaesManager` (sin modificaciones de código durante `F10.2B.3B.2`)

---

## 1. Síntesis del resultado efectivo

Durante el intento autorizado y supervisado de la primera autorización OAuth real de Mercado Libre México (`Lumaes Manager`, App ID `1932960715884204`):

1. **Bloques A, B, C, D y F completados sin incidencias:**
   - Pre-verificaciones aprobadas y **Seller ID** confirmado personalmente por el propietario como **`COINCIDE`**.
   - **Client Secret** instalado privadamente por el propietario (`POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK` y `CLIENT_SECRET_OK`).
   - Mediador aprovisionado (`AddEgress` -> `EGRESS_PROVISIONED_OK`, `UPGRADE_V3_OK`, `EGRESS_FILES_OK`) reutilizando `lumaescommercial_egresskey` intacto.
   - Despliegue selectivo ejecutado (`api`, `web` y `egress` sobre la imagen auditada `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`), manteniendo intactos `postgres`, `redis`, `receiver`, `proxy` y `connector`.
   - Ventana puntual abierta por `600 s` (`windowId: f7b6179f-f5bb-410d-ba22-26f40aa4658d`).

2. **Bloque G–H detenido por rechazo local `scope_invalid` tras respuesta `HTTP 200` real:**
   - El propietario completó Cloudflare Access, MFA, login `OWNER`, consentimiento real en Mercado Libre México, retorno seguro (`/integracion/mercadolibre/continue`) y `Confirmar canje`.
   - `POST https://api.mercadolibre.com/oauth/token` obtuvo **`HTTP 200`** real en `445 ms` (`token_calls=1`), acreditando aceptación remota de App ID, Client Secret, PKCE y `code`.
   - Inmediatamente después, la función `validateOAuthScopes(token.scope)` en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L33-L49) rechazó localmente el formato de `token.scope` con **`reason='scope_invalid'`**, sin llegar a llamar `GET /users/me` (`me_calls=0`) ni cifrar tokens locales (`held=0`).

3. **Cierre seguro, preservación de evidencia y estado comercial final (Bloques I, J, K):**
   - Antes de cerrar se capturaron logs (`egress-1` y `api-1`, vacíos sin filtraciones) y estado SQL `READ ONLY`.
   - `CloseAuthWindow` restauró `ML_MODE=PREPARACION` (`generation=1`, `stopped=false`, `heldFlows=0`).
   - `EgressDown` detuvo y retiró el contenedor `egress`, conservando `lumaescommercial_egresskey`, `/keys/api/client`, PostgreSQL y la continuidad ininterrumpida de `postgres`, `redis`, `receiver`, `proxy`, `connector` y servicios ajenos (`rem.lumaes.store`).

---

## 2. Hallazgos detectados que detienen la autorización (candidatos a Codex)

1. **Bloqueante (`scope_invalid` en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs#L33-L49)):** La validación `!/^[a-z_]+(?: [a-z_]+)*$/.test(rawScope)` colapsa múltiples condiciones válidas o diagnósticas (espacios al inicio/final o dobles, cadena omitida/vacía, caracteres `:` `.` `-` dígitos o mayúsculas, o duplicados) bajo el código opaco `scope_invalid`, impidiendo la primera vinculación real.
2. **Observabilidad (`api_audit` duplicado en `oauth.cjs` + `egress.cjs`):** Un único `POST /oauth/token` saliente generó dos filas en `public.api_audit` (`id=1` en `component='egress_mediator'` a `445 ms` y `id=2` en `component='oauth'` a `461 ms`).

Conforme a las secciones 26, 27 y 30 de la especificación, **no se modificó código ni se repitió el intento**. El propietario debe **revocar externamente `Lumaes Manager` en Mercado Libre** antes de cualquier nuevo intento tras la remediación revisada por Codex.

---

## 3. Índice de entregables

- [verificaciones-previas.md](verificaciones-previas.md) · [confirmacion-seller-id.md](confirmacion-seller-id.md) · [instalacion-client-secret.md](instalacion-client-secret.md)
- [aprovisionamiento-egress.md](aprovisionamiento-egress.md) · [despliegue-imagen-auditada.md](despliegue-imagen-auditada.md) · [autorizacion-oauth-real.md](autorizacion-oauth-real.md)
- [validacion-identidad.md](validacion-identidad.md) · [custodia-tokens.md](custodia-tokens.md) · [consumo-api-real.md](consumo-api-real.md)
- [cierre-autorizacion.md](cierre-autorizacion.md) · [estado-comercial-final.md](estado-comercial-final.md) · [continuidad-servicios.md](continuidad-servicios.md)
- [respaldo-posterior-oauth.md](respaldo-posterior-oauth.md) · [expiracion-tokens.md](expiracion-tokens.md) · [incidencias.md](incidencias.md)
- [handoff-renovacion-controlada.md](handoff-renovacion-controlada.md) · [pendientes.md](pendientes.md)
