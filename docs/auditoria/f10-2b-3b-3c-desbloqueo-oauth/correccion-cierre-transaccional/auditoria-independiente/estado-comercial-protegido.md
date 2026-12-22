# Estado comercial protegido y actualización de `H-07` (`Sección 24`, `25`, `29`)

Todas las comprobaciones sobre infraestructura comercial y laboratorios previos se realizaron **exclusivamente mediante inspección de solo lectura**. No se inició PostgreSQL comercial, no se modificaron contenedores ni volúmenes existentes, no se abrió ningún archivo `.box` privado y no se realizaron nuevas solicitudes a Mercado Libre.

## 1. Inventario protegido de `lumaescommercial` (sin cambios)

| Contenedor | Imagen actual | Estado | ExitCode | `OOMKilled` | `RestartPolicy` | `FinishedAt` |
|---|---|---|---|---|---|---|
| `lumaescommercial-postgres-1` | `postgres:18-bookworm@sha256:e742a266...` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.78026781Z` |
| `lumaescommercial-redis-1` | `redis:7.4-alpine@sha256:7f7d30b7...` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.779014165Z` |
| `lumaescommercial-api-1` | `lumaescommercial:2a` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.777746369Z` |
| `lumaescommercial-web-1` | `lumaescommercial:2a` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.779879511Z` |
| `lumaescommercial-proxy-1` | `lumaescommercial:2a` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.781174913Z` |
| `lumaescommercial-receiver-1` | `lumaescommercial:2a` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.780424451Z` |
| `lumaescommercial-connector-1` | `cloudflare/cloudflared@sha256:4955524a...` | `exited` | `255` | `false` | `no` | `2026-12-21T14:22:44.778523883Z` |

- **Volúmenes comerciales preservados (`10/10`):** `lumaescommercial_admin`, `lumaescommercial_apikey`, `lumaescommercial_pgdata`, `lumaescommercial_pgkey`, `lumaescommercial_proxykey`, `lumaescommercial_receiverkey`, `lumaescommercial_redisdata`, `lumaescommercial_rediskey`, `lumaescommercial_tunnelkey`, `lumaescommercial_webkey`.
- **Mediador de egreso:** `lumaescommercial_egresskey` **inexistente** (`Error response from daemon: get lumaescommercial_egresskey: no such volume`). Imagen `lumaescommercial:3c-close-01` **no desplegada**.
- **Alcance de la verificación:** Como PostgreSQL comercial permanece detenido sin intervención, en esta auditoría **no** se da por verificada en vivo la persistencia SQL (`PREPARACION`, `generation=1` o ausencia de tokens); tampoco está acreditada todavía la causa exacta del cierre simultáneo `Exited (255)`.

## 2. Preservación de entornos privados y ajenos

- **Entornos privados de testing:** `lumaui102` intacto (`api`/`postgres`/`redis`/`web`/`worker` en `Up (healthy)`, `oauthfake`/`wiremock` en `Exited (255)`); `lumaaudit155` detenido e intacto (`Exited`); `lumaes-manager-test-f03` detenido e intacto (`Exited`).
- **Servicios ajenos al proyecto:** `guacamole`, `guacamole-db`, `guacd`, `jboss81`, `postgres18`, `postgres_waiter` y `rem.lumaes.store` intocados y operando normalmente.
- **Almacenamiento de laboratorio:** Todos los volúmenes `_fixture` de las corridas `lc3*` y de `lc3probe01` se conservaron intactos (cero `docker volume rm`, cero limpiezas globales).

## 3. Actualización del estado de `H-07` (`Sección 25`)

- **Confirmado por el propietario:** disponibilidad en equipo de respaldo comercial `.box` del `17` de diciembre, respaldo `.box` del `20` de diciembre, llaves de recuperación del `20` de diciembre y demás credenciales privadas.
- **Permanece pendiente para concluir `H-07`:**
  1. Confirmación expresa de almacenamiento externo separado de copias y llaves de recuperación.
  2. Verificación operativa aislada (`Verify`) del respaldo del `20` de diciembre cuando se ejecute con autorización.
  3. Estado de la llave de recuperación del `17` de diciembre (aclarándose expresamente que su ausencia **no** bloquea la recuperación si el respaldo vigente del `20` de diciembre y su llave resultan suficientes tras verificarse).
