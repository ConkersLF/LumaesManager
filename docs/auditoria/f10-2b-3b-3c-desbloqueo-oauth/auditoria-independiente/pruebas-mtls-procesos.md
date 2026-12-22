# Pruebas independientes entre procesos en contenedores mediante mTLS (Sección 15)

## Diseño y separación explícita de canales

Para superar la limitación señalada en la entrega de Codex (que había conectado `coordinator` y `createMediator` en el mismo proceso), se levantó un **laboratorio aislado multi-contenedor** (`luma3caudit_iso_113038`) con red interna Docker sin acceso a Internet ni a Mercado Libre (`--internal`), PostgreSQL 18 privado (`luma3caudit_iso_113038-pg1` con `guard_v3.sql` y rol `egress_mediator`), certificados sintéticos independientes y proveedor OAuth sintético (`mlfake`):

- **Canal mTLS auditado (entre procesos y contenedores separados sobre TCP):**
  1. **`server.cjs` sin modificar en modo `egress`** (`luma3caudit_iso_113038-egress-real:8443`, usuario `1000:1000`, `read_only`, `cap_drop ALL`, `no-new-privileges`) con secretos sintéticos propios (`uid 1000`, `0400`).
  2. **Mediador en proceso dedicado** (`luma3caudit_iso_113038-egress-proc:8443`) ejecutando `startMediatorProcess` + `createMediator(enforceWindowDb: true)` conectado a PostgreSQL real como `egress_mediator`.
  3. **Coordinador en contenedor cliente separado** conectado por HTTPS mTLS (`createMediatedTransport` equivalente con `cert`/`key` `CN=api` y `ca` fijada al certificado del servidor `egress`).
- **Canal proveedor simulado (distinguido explícitamente):** el tráfico de salida final del mediador en `egress-proc` apuntó al contenedor HTTPS sintético `mlfake:8443` en la red interna aislada; no hubo salida WAN ni contacto real con Mercado Libre.

## Matriz de comprobaciones mTLS ejecutadas y aprobadas

| Comprobación entre contenedores independientes | Contenedor / Objetivo | Resultado real observado |
| :--- | :--- | :--- |
| **Petición sin certificado de cliente** | `egress-real:8443` (`server.cjs` sin modificar) | Rechazada en handshake TLS (`rejectUnauthorized: true`). |
| **Certificado de cliente firmado por CA no confiable (`rogueCaApi`, `CN=api`)** | `egress-real:8443` | Rechazada en handshake TLS. |
| **Certificado de otro servicio (`CN=web`, no incluido en `ca: [selfCert, apiPeer]`)** | `egress-real:8443` | Rechazada en handshake TLS. |
| **Certificado confiable en `ca` pero con `CN` distinto (`CN=egress !== 'api'`) hacia `/mediate`** | `egress-real:8443` (`egress.cjs:550`) | **HTTP `401 { "error": "peer_denied" }`**. *(Nota: `/__health_probe` se evalúa antes en `línea 547` para permitir `healthcheck.cjs` local con `selfCert`).* |
| **Certificado de servidor incorrecto en cliente (`api` validando CA equivocada)** | `egress-real:8443` | Rechazado por el cliente en verificación TLS del servidor. |
| **Certificado `CN=api` válido + `/__health_probe` + rutas bloqueadas (`/orders/search`, `refresh_token`, `/users/me` sin canje)** | `egress-real:8443` + `pg1` (`guard_v3`) | `/__health_probe` → `200`; en `PREPARACION` → `403 mode_blocked`; en `AUTORIZACION_PUNTUAL` → `403 route_denied`, `403 refresh_blocked`, `403 token_binding_mismatch` (`MTLS_SERVER_REAL_EGRESS_PASS`). |
| **Recorrido completo `1+1` con 10 URN (375 chars) e ID `> 2^53` entre contenedores `api` y `egress-proc`** | `api` contenedor ↔ mTLS ↔ `egress-proc` ↔ `mlfake` + `pg1` | `outcome = 'held'`, `scope = 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `token_calls = 1, me_calls = 1, status = 'consumed'` (`MTLS_BINDING_AND_RACE_PASS`). |
| **Manipulación de `correlationId`, bearer, 2do canje y reinicio completo de `egress-proc` entre canje y `/users/me`** | `api` ↔ mTLS ↔ `egress-proc` | Todos denegados con `403 token_binding_mismatch` o `window_call_limit`; tras `docker restart egress-proc`, `/users/me` falló cerrado por pérdida de `boundTokens` en RAM (`MEDIATOR_RESTART_WIPED_BINDING_PASS`). |

## Garantía acreditada

El canal inter-proceso mTLS real (`egress.cjs` / `server.cjs` con `allowedPeerCn: 'api'`, aislamiento de certificados, vínculo `correlationId`/`windowId`/bearer e invalidación tras reinicio del mediador) queda **acreditado empíricamente en contenedores independientes**, distinguiendo explícitamente la simulación del proveedor externo (`mlfake`).
