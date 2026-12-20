# F10.2B.2B · Consumo efectivo medido de recursos (reposo y carga sintética)

Todas las cifras siguientes corresponden a **mediciones reales observadas** con `docker stats --no-stream` y consultas PostgreSQL en esta sesión sobre la imagen `lumaescommercial:2a` (`lumb2aprivate`) y sobre los servicios activos locales (`lumaes-manager`, `cloudflared`). Las proyecciones futuras se detallan por separado en [dimensionamiento-vps.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/dimensionamiento-vps.md).

## 1. Medición de los 6 contenedores del entorno comercial inicial (`lumb2aprivate`)

| Servicio | CPU (reposo) | RAM (reposo) | CPU (post-carga) | RAM (post-carga) | Net I/O post-carga | Block I/O | PIDs (reposo / carga) | Capa RW |
|---|---|---|---|---|---|---|---|---|
| `postgres` | `5.61 %` | `28.61 MiB` | `0.03 %` | `34.30 MiB` | `76.6 kB / 43.8 kB` | `197 kB / 2.04 MB` | `10 / 12` | `36.8 KiB` |
| `redis` | `2.76 %` | `5.25 MiB` | `2.70 %` | `4.78 MiB` | `2.25 kB / 6.27 kB` | `0 B / 0 B` | `7 / 7` | `16.4 KiB` |
| `api` | `0.01 %` | `23.90 MiB` | `0.01 %` | `24.01 MiB` | `14.8 kB / 7.1 kB` | `0 B / 0 B` | `12 / 12` | `24.6 KiB` |
| `web` | `0.02 %` | `17.28 MiB` | `7.07 %` | `17.81 MiB` | `8.8 kB / 7.09 kB` | `0 B / 0 B` | `12 / 12` | `24.6 KiB` |
| `receiver` | `7.67 %` | `17.53 MiB` | `0.03 %` | `20.89 MiB` | `75.8 kB / 120 kB` | `0 B / 0 B` | `12 / 12` | `24.6 KiB` |
| `proxy` | `7.06 %` | `16.75 MiB` | `9.61 %` | `20.26 MiB` | `150 kB / 137 kB` | `0 B / 0 B` | `8 / 12` | `24.6 KiB` |
| **Total 6 servicios** | **~23 % snapshot** | **`109.32 MiB`** | **~19 % snapshot** | **`122.05 MiB`** | — | — | **61 / 67** | **`151.6 KiB`** |

*Nota sobre CPU:* Las instantáneas de `docker stats --no-stream` incluyen sondas `healthcheck` cada `2–3 s` (`node /workspace/commercial/healthcheck.cjs` o `pg_isready`/`redis-cli ping`); en estado estacionario sin sondas, el consumo CPU basal de Node/Postgres/Redis se mantiene mínimo.

## 2. Medición en vivo sobre `lumaescommercial` completo (`7` contenedores activos con túnel QUIC y sesiones `OWNER`)

| Servicio (`lumaescommercial`) | CPU (reposo post-acceso) | Memoria viva observada | Net I/O acumulada |
|---|---|---|---|
| `lumaescommercial-postgres-1` | `0.00 %` | `63.07 MiB` | `59.3 kB / 41.1 kB` |
| `lumaescommercial-web-1` | `0.01 %` | `38.40 MiB` | `45.6 kB / 28.5 kB` |
| `lumaescommercial-receiver-1` | `0.01 %` | `22.68 MiB` | `7.76 kB / 7.75 kB` |
| `lumaescommercial-api-1` | `0.01 %` | `22.44 MiB` | `16.7 kB / 9.59 kB` |
| `lumaescommercial-proxy-1` | `0.03 %` | `22.01 MiB` | `87.9 kB / 74 kB` |
| `lumaescommercial-connector-1` (`cloudflared` QUIC) | `0.21 %` | `18.94 MiB` | `549 kB / 664 kB` |
| `lumaescommercial-redis-1` | `2.73 %` | `5.61 MiB` | `6.45 kB / 14.3 kB` |
| **Total entorno comercial activo (`7` servicios)** | **~3 %** | **`~193.15 MiB`** | — |

- **Referencia adicional medida del conector preexistente (`rem.lumaes.store`):** `52.93 MiB` RAM (`0.27 % CPU`).
- **Contenedores completos Next.js / Fastify / BullMQ (`lumaes-manager-*` y `lumaf12local-*` medidos en reposo):**
  - `web` (Next.js 16 SSR/BFF): `135.3 MiB` (`lumaes-manager-web-1`), `135.4 MiB` (`lumaf12local-web-1`).
  - `api` (Fastify + Prisma): `123.3 MiB` (`lumaes-manager-api-1`), `119.0 MiB` (`lumaf12local-api-1`), `145.5 MiB` (`lumaui102-api-1`).
  - `worker` (BullMQ / procesamiento autónomo): `44.91 MiB` (`lumaes-manager-worker-1`), `50.28 MiB` (`lumaf12local-worker-1`).
  - `postgres` y `redis`: `30.55 MiB` y `14.35 MiB` (`lumaes-manager`).

## 3. Latencias, crecimiento de PostgreSQL y logs

- **Latencia de recepción HTTPS (`commercial-trial.cjs`, `proxy -> receiver -> pg`, 100 avisos + duplicados):**
  - HTTPS end-to-end local: mediana **`2.975 ms`**, P95 **`4.205 ms`**, P99 **`15.833 ms`**, máximo **`20.768 ms`**.
  - SQL interno `preserve()`: mediana **`1.439 ms`**, P95 **`2.077 ms`**, P99 **`12.961 ms`**, máximo **`18.276 ms`**.
  - *Límite de validez:* estas latencias reflejan bucle local Docker; **no deben extrapolarse** a latencia punta a punta en Internet o a través del borde Cloudflare.
- **Crecimiento observado en PostgreSQL (`quarantine`):**
  - Antes del ensayo: `642` filas (`8,672,959 B` BD total; `237,568 B` tabla + índices `public.notices`).
  - Después del ensayo (+`106` filas netas → `748` filas totales, `189` duplicados absorbidos): `8,722,111 B` BD total (**`+49,152 B`** = `+48 KiB`), `286,720 B` en `public.notices` (**`~464 B/fila`** para avisos reales típicos).
  - Bajo carga extrema sintética de abuso de longitud máxima (`180` B resource, `128` B event, `scripts/commercial-quota-test.sql`), cada fila con índices promedia **`~1,283 B/fila`** (`missing-id` + `variant`), acotada por el techo duro global de `256 MiB`.
- **Política de logs Docker (`compose.commercial.yaml`):** `json-file` con `max-size: "5m"`, `max-file: "3"`, garantizando cota máxima de **`<= 15 MiB` por contenedor** (`<= 105 MiB` con `connector` incluido).

## 4. Imagen en disco

- `lumaescommercial:2a` = `1.62 GB` (`sha256:c7d8c48821d2...`), `postgres:18-bookworm` = `656 MB`, `redis:7.4-alpine` = `58.5 MB`, `cloudflare/cloudflared:latest` = `98.6 MB`. Suma bruta de imágenes base comerciales: **`~2.43 GB`**.
