# Continuidad de servicios y protección de infraestructura

## Servicios comerciales preservados sin reinicio

Se comprobó mediante `Test-LumaesContinuity` después de `EgressUp` + recreación selectiva de `api`/`web`, después de `OpenAuthWindow`, después de `CloseAuthWindow` y al concluir `EgressDown` (`CONTINUITY_OK` → `CONTINUITY_POST_CLOSE_OK` → `CONTINUITY_FINAL_OK`):

| Contenedor | Identificador de contenedor preservado | `State.StartedAt` | Estado final |
|---|---|---|---|
| `/lumaescommercial-postgres-1` | `b3e548d36d6189753c08cc14188d0bd64472497fef82f9eff81c02ea35124bcd` | `2026-12-17T19:16:19.347397345Z` | `Up 8 hours (healthy)` |
| `/lumaescommercial-redis-1` | `eb598f4ee636659038d03f088c770c7a980622ea667001e5da92e65b8a6e069d` | `2026-12-17T21:56:55.457701012Z` | `Up 6 hours (healthy)` |
| `/lumaescommercial-receiver-1` | `a4d8c1823d6ada8c08dcfdefa01752e9f598eb1449a1358f818ecc28c3e1a391` | `2026-12-17T22:38:29.683018433Z` | `Up 5 hours (healthy)` |
| `/lumaescommercial-proxy-1` | `8c32c7d34897cf0c74bc449fad4aec1ae1408944e4f5acc16c43200cb64317df` | `2026-12-17T22:38:41.076888922Z` | `Up 5 hours (healthy)` |
| `/lumaescommercial-connector-1` | `20420b6a9d425d8d7ef8e492b9f82866c900de5a9d678ad0f1ef25eec49b9d3a` | `2026-12-17T22:38:46.512488351Z` | `Up 5 hours` |

## Infraestructura y servicios ajenos intactos

Se verificó mediante `docker ps` y `docker volume ls` que permanecieron activos y sin alteración:

- `cloudflared`, `guacamole`, `guacd`, `guacamole-db` (`rem.lumaes.store` y servicios administrativos intactos).
- `lumaf12local-*`, `lumaui102-*`, `lumaes-manager-*`, `lumaf061q-renew-1`, `lumaf06v-renew-1`, `lumaf06v-renew-2`.
- Volúmenes existentes del propietario y respaldos en `D:\RespaldosLumaes\`.
- Cero limpiezas globales, cero eliminaciones de volúmenes y cero cambios en Cloudflare/DNS.
