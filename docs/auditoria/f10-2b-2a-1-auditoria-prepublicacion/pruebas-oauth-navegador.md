# F10.2B.2A.1 · Pruebas de flujo OAuth en navegador real Chromium

Ejecutadas en navegador real Headless Chromium (`lumaaudit141-browser:test`, Playwright `/usr/bin/chromium`) sobre una red Docker aislada interna (`--internal`), con reenvío TCP loopback en puerto `443`, resolución virtual (`--host-resolver-rules`) para `manager.lumaes.store`, `api.lumaes.store`, `demo.lumaes.store` y `provider.mercadolibre.test`, pinning de clave pública SPKI (`--ignore-certificate-errors-spki-list`), `proxy`/`web`/`api`/`receiver` ejecutando `lumaescommercial:2a` (`server.cjs`), proveedor sintético OAuth y proceso separado de mediador de egreso (`egress.cjs`) conectados a PostgreSQL y Redis.

> **Alcance y transparencia:** El entorno comercial real con `lab=false` y `ML_MODE=PREPARACION` mantiene `prepare`, `callback`, `start`, `confirm`, `revoke` y todo egreso bloqueados (`403`). Estas pruebas validaron el circuito completo contra el proveedor ficticio aislado sin usar Mercado Libre real.

## Matriz de escenarios ejecutados en Chromium (14/14 aprobados)

| # | Escenario requerido | Verificación real en Chromium y backend | Resultado |
|---|---|---|---|
| 1 | **Exposición de `demo.lumaes.store`** | Navegación TLS a `https://demo.lumaes.store/` | HTTP `404` (`BRW_DEMO_404_OK`) |
| 2 | **Cookies host-only `OWNER` y ausencia en API** | Login `OWNER` en `https://manager.lumaes.store`; inspección `ctx.cookies()` | `__Host-owner` con `httpOnly`, `secure`, `SameSite=Strict`, `domain=manager.lumaes.store`; ausente en `api.lumaes.store` (`BRW_HOST_ONLY_OWNER_COOKIE_OK`) |
| 3 | **Navegación cross-site y emisión `__Host-flow` en API** | Click `#btn-start` → `/integracion/mercadolibre/start` → `https://api.lumaes.store/auth/mercadolibre/prepare` → `https://provider.mercadolibre.test/authorization` | `__Host-flow` con `httpOnly`, `secure`, `SameSite=Lax`, `domain=api.lumaes.store`; ausente en `manager.lumaes.store` (`BRW_CROSS_SUBDOMAIN_PREPARE_HOST_FLOW_OK`) |
| 4 | **Callback, retorno limpio, `confirm` y token `v2.k1` cifrado** | Autorización en `provider` → `api/callback` → `303 /integracion/mercadolibre/continue` (query vacía) → `#continue-panel` → `#btn-confirm` | `__Host-flow` expirado; `proxy`→`api`→`egress`→`provider` devuelve `Cuenta en cuarentena · Identidad validada`; token descifrado y validado en PostgreSQL (`BRW_HAPPY_FLOW_QUARANTINE_AND_V2_HELD_OK`) |
| 5 | **Consumo único y reutilización** | Reenvío en navegador de URLs ya usadas de `/prepare?state=...` y `/callback?code=...&state=...` | Ambas devuelven HTTP `400` (`BRW_SINGLE_USE_REPLAY_BLOCKED_OK`) |
| 6 | **Revocación puntual en panel** | Click `#btn-revoke` tras sesión validada | UI muestra `Revocación`; tokens eliminados en BD (`BRW_REVOKE_OK`) |
| 7 | **Variante oficial ML `?error=access_denied&error_description=...`** | Click `#btn-deny` en `provider` → retorno por `/callback` → `/continue` → `/integracion/mercadolibre` | Aceptado limpio (`Error · Autorización cancelada por el usuario`), sin filtrar `error_description` (`BRW_ML_ERROR_DESCRIPTION_OK`) |
| 8 | **PKCE incorrecto** | Provider altera desafío esperado; usuario confirma canje | Intercambio rechazado por `provider`; flujo pasa a `Error` (`uncertain`), sin guardar tokens ni reintentar (`BRW_INVALID_PKCE_OK`) |
| 9 | **`state` incorrecto y cookie `__Host-flow` manipulada** | Petición callback con `state` ajeno e inyección de `__Host-flow` falso en `api.lumaes.store` | Ambos devuelven HTTP `400` (`BRW_BAD_STATE_AND_COOKIE_OK`) |
| 10 | **Expiración durante flujo** | Vencimiento `flows.expires < now()` y eliminación en Redis antes del callback | Callback devuelve HTTP `400` (`BRW_EXPIRATION_OK`) |
| 11 | **Dos pestañas competidoras simultáneas** | `Promise.all` con dos pestañas navegando al mismo `callback?code=...&state=...` | Una obtiene `303 -> 200 /continue` y la competidora obtiene `400` (`BRW_COMPETING_TABS_RACE_OK [ 200, 400 ]`) |
| 12 | **Sesión sustituida (`Context B` vs `Context A`)** | Nuevo contexto inicia otra sesión `OWNER` y navega a `/integracion/mercadolibre` + intenta `fetch POST /confirm` con CSRF propio | Vista advierte `Sesión distinta a la original`, oculta confirmación y `POST /confirm` forjado responde `403` (`BRW_SWAPPED_SESSION_BLOCKED_OK`) |
| 13 | **Cierre de sesión durante el flujo** | Pestaña secundaria ejecuta `POST /logout` mientras Pestaña 1 aprueba en proveedor | Al volver por `/continue` hacia `/integracion/mercadolibre`, recibe formulario `401` (`BRW_LOGOUT_DURING_FLOW_OK`) |
| 14 | **`STOP` durante autorización** | Mientras navegador espera en proveedor, se activa `STOP` (`stopped=true, generation+1`); luego callback y login | Callback rechazado con `403`; panel invalida sesión (`401`) y `/login` bloqueado con `403` (`BRW_STOP_DURING_AUTH_OK`) |

Adicionalmente se comprobó el bloqueo en el mediador de egreso separado y la auditoría en `api_audit` (`BRW_EGRESS_AND_API_AUDIT_OK count=10`).
