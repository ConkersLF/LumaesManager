# F10.2B.2A · Escenarios operativos verificados

Todas las pruebas se ejecutaron sin credenciales reales, sin red externa hacia Mercado Libre ni Cloudflare y distinguiendo explícitamente el nivel de ejecución de cada evidencia.

## 1. Infraestructura y aprovisionamiento

| Escenario | Tipo de prueba | Resultado observado |
|---|---|---|
| Validación de `compose.commercial.yaml` en perfiles base, `install`, `prepare`, `future` | Proceso / CLI (`docker compose config --quiet`) | Salida `0` en todos los perfiles; cero rutas Windows y cero puertos publicados |
| Contenedor `connector` (`profiles: [future]`) deshabilitado por defecto | Proceso / CLI (`docker compose --profile future run --rm connector`) | Ejecutó `cloudflared version 2026.10.7` offline (`network_mode: none`) |
| Base nueva vacía y `ml_mode=PREPARACION` con `lab=false` | Contenedores aislados efímeros (`10.247.143.0/28`) | `FRESH_COMMERCIAL_EMPTY_DB_OK`: `app=1932960715884204`, `0` ventas, `0` flujos, `0` avisos, `0` sesiones |
| Separación de `OWNER`, sesiones y rechazo de variables de testing / modos inválidos | Contenedores aislados + Vitest | `STARTUP_REFUSALS_OK`: `server.cjs` aborta ante `ML_MODE=ACTIVO` o banderas de laboratorio |
| Secretos ausentes, vacíos, permisos `0o444`, symlink, claves repetidas, versión incompatible | Contenedor `lumaescommercial:2a` (`BLOCK_C_PASS` + `PROVISION_CLI_PASS`) | Todos rechazados; Client Secrets de longitudes 10/32/64/128 aceptados sin regla rígida |
| Bloqueo de `provision.cjs` sobre directorios `/keys` o `/prior` no vacíos | Contenedor `lumaescommercial:2a` (`PROVISION_CLI_PASS`) | Negativa explícita a sobrescribir claves o datos existentes |
| Roles SQL limitados y consultas negativas cruzadas (`oauth`, `intake`, `panel`, `audit`, `archive`) | Integración PostgreSQL real (`lumb2aprivate`) | `SQL_NEGATIVES_OK 15` (`SQLSTATE 42501`) + `SQL negatives 8` en `commercial-trial.cjs` |
| Verificación mTLS entre `proxy` y `web`/`api`/`receiver`, rutas públicas ajenas y `demo.lumaes.store` | Contenedores efímeros + `lumb2aprivate` | `MTLS_PEER_ENFORCEMENT_OK`: cliente sin cert rechazado en backend; `proxy` responde `404` en `demo.lumaes.store` y `/lab` |

## 2. OAuth, PKCE y cuarentena

| Escenario | Entorno de ejecución | Resultado observado |
|---|---|---|
| Bloqueo total de inicio/canje cuando `lab=false` y `ML_MODE=PREPARACION` | Contenedor efímero + `lumb2aprivate` | `COMMERCIAL_LAB_FALSE_OAUTH_GATE_BLOCKED_OK`: `POST /integracion/mercadolibre/*` → `403`, `GET /auth/mercadolibre/callback` → `403` |
| Inicio OAuth autorizado, `state` erróneo/expirado, repetición concurrente de callback, PKCE inválido, cookie inválida y sesión sustituida | Contenedor efímero aislado (`lab=true` sintético) + Vitest | Rechazo determinista; carrera concurrente devuelve `[303, 400]` (consumo único atómico en Redis + PostgreSQL) |
| Discrepancia de vendedor en `/users/me` y canje incierto | Contenedor efímero aislado (`lab=true` sintético) | Flujo marcado como `rejected` (`Error`), conexión bloqueada, identidad preservada como texto |
| Token cifrado `v2.k1`, identidad validada en cuarentena, rotación `rekey` (`k1`→`k2`) y rechazo `missing-key` | Contenedor efímero aislado + `common.cjs` | `REKEY_AND_BACKUP_VERIFY_HELD_OK`: tokens cifrados inaccesibles para `panel`/`intake`; falla seguro si falta `k1` |
| Revocación, corte `STOP` y bloqueo de lecturas/escrituras comerciales | Contenedor efímero + `lumb2aprivate` + Vitest | `revoke`/`stop` limpian secreto cifrado e invalidan `panel_sessions`; egreso a `/orders`, `/messages` y mark-as-read denegado |

## 3. Receptor durable de notificaciones

| Escenario | Entorno de ejecución | Resultado observado |
|---|---|---|
| Aviso válido (`orders_v2`, `payments`, `messages`), duplicado idempotente, aviso durante autorización y variantes | `lumb2aprivate` (`proxy` → `receiver` → `postgres`) | HTTP `200` tras commit SQL (`430` filas conservadas en `status='hold'`, `159` duplicados, `5` variantes, `10` `missing-id`) |
| Aplicación ajena, vendedor ajeno, cuerpo > 8192 bytes, campos repetidos, JSON anidado no admitido | `lumb2aprivate` + Vitest | HTTP `400`, `413`, `415` según protocolo; cero filas contaminadas |
| PostgreSQL detenido, Redis detenido y recuperación automática | `lumb2aprivate` | Con Redis detenido: `200` (`outage redis OK`); con PostgreSQL detenido: `503` (`outage offline OK`); al reiniciar PostgreSQL: `200` (`outage resume OK`) |

## 4. Seguridad, egreso, recuperación e interfaz

- **Egreso de red aislado (`lumb2aprivate-api-1`):** `EGRESS_ISOLATION { dnsFailed: true, netFailed: true }` verificado desde dentro del contenedor (9 redes `internal: true`).
- **Interruptor de emergencia (`STOP`):** verificado en `lumb2aprivate` (`TLS STOP login blocked OK`: rechaza login con `403` e invalida sesiones previas mientras `receiver` mantiene persistencia segura).
- **Respaldo y restauración sintéticos:** `lumb2aprivate` (`BACKUP_VERIFY_OK: restored restore_09bee675ee6e2ec4 0 216`) y ensayo efímero con flujo `held` (`restored restore_5eead007fa27ad0a 1 0`); clave incorrecta, clave vacía y caja alterada rechazadas antes de tocar PostgreSQL.
- **UI y navegador real:** UI v01–v18 validada con Playwright (`lumaaudit141-browser:test`, `60/60` comprobaciones superadas en 1366×768 y 390×844 claro/oscuro); vista comercial `/integracion/mercadolibre` verificada en sus 7 estados siempre con botón de conexión deshabilitado.
