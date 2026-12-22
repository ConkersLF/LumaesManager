# Diagnóstico no destructivo de contenedores comerciales detenidos (Sección 23)

## Evidencia directa recolectada (sin arrancar, reiniciar ni consultar bases de `lumaescommercial`)

1. **Host Windows, unidad `D:` y Docker/WSL:**
   - Unidad `D:` montada y saludable (`NTFS`, `Fixed`, `Healthy / OK`, `890.23 GB` libres de `931.41 GB`).
   - WSL 2 operando (`docker-desktop Running 2`) y Docker Engine `29.10.2` (`linux`).
2. **Estado exacto de los 7 contenedores de `lumaescommercial`:**

| Contenedor | Imagen efectiva (ID) | Estado / Salida | OOMKilled | Error Docker | RestartPolicy | FinishedAt (UTC) |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `lumaescommercial-connector-1` | `cloudflare/cloudflared@sha256:4955524aeaa3...` | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.778Z` |
| `lumaescommercial-proxy-1` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.781Z` |
| `lumaescommercial-web-1` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.779Z` |
| `lumaescommercial-api-1` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.777Z` |
| `lumaescommercial-redis-1` | `redis:7.4-alpine@sha256:7f7d30b7fdd0...` | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.779Z` |
| `lumaescommercial-receiver-1` | `lumaescommercial:2a` (`sha256:2ca2b9f2...`) | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.780Z` |
| `lumaescommercial-postgres-1` | `postgres:18-bookworm@sha256:e742a2668255...` | `Exited (255)` | `false` | `""` | `no` | `2026-12-21T14:22:44.780Z` |

3. **Logs saneados e infraestructura asociada:**
   - Último log de `lumaescommercial-postgres-1`: checkpoint rutinario `2026-12-20 21:01:40.853 UTC` sin mensajes `SIGTERM` ni pánico previo; `lumaescommercial-redis-1` tampoco registra apagado ordenado por señal.
   - `lumaescommercial-connector-1` montaba `D:\Desarrollo\LumaesManager\infrastructure\commercial\tunnel.yml` (`ro`) + volumen `tunnelkey`, registrando conexión QUIC saludable inicial del `2026-12-20T18:39:15Z`.
   - Existen intactos los **10 volúmenes** (`admin`, `apikey`, `pgdata`, `pgkey`, `proxykey`, `receiverkey`, `redisdata`, `rediskey`, `tunnelkey`, `webkey`) y las **10 redes**. **`lumaescommercial_egresskey` no existe.**
4. **Evidencia cruzada en el resto de contenedores del host:**
   - Todos los demás contenedores activos del equipo (`lumaui102-*`, `jboss81`, `guacamole`, `guacamole-db`, `guacd`, `postgres18`, `postgres_waiter`, `pgadmin`, `cloudflared`) poseen **`Restart=unless-stopped`** y muestran arranque simultáneo en **`2026-12-21T14:32:58Z..59Z`** (exactamente `10 min 14 s` después de `14:22:44Z`).

## Causas acreditadas frente a hipótesis

- **Acreditado:** los 7 contenedores de `lumaescommercial` se detuvieron dentro de una ventana de **4 milisegundos** sin OOM ni error de aplicación, sin apagar limpiamente PostgreSQL/Redis, y 10 minutos después se reiniciaron todos los demás servicios del host que tenían `Restart=unless-stopped`, permaneciendo detenidos únicamente aquellos con `Restart=no`.
- **Explicación consistente más probable (causa externa al código):** interrupción/reinicio del daemon Docker Desktop / WSL 2 / host Windows a las `14:22:44 UTC`, con políticas `Restart=no` cumpliendo su diseño de seguridad en `lumaescommercial`. **No hay evidencia de fallo OAuth ni pérdida de volúmenes**, aunque la detención abrupta de `postgres-1` implica que en el arranque controlado posterior PostgreSQL ejecutará recuperación WAL automática.
- **No verificado en vivo (antecedentes históricos pendientes de inspección al arrancar):** modo interno efectivo (`PREPARACION`), `generation=1`, `Client Secret` diferido, ausencia de tokens y continuidad actual del túnel en Cloudflare.
