# Estado comercial efectivo al cierre de esta sesión (`Sección 28` y `Sección 31`)

## 1. Inventario vivo de contenedores `lumaescommercial`

| Contenedor | Imagen efectiva | Estado observado | Puertos host | Observación |
|---|---|---|---|---|
| `lumaescommercial-postgres-1` | `postgres:18-bookworm@sha256:e742a266...` | `Up (healthy)` | Interno (`5432/tcp:null`) | Mismo contenedor `4dd66e233a81`; WAL limpio; `PREPARACION`, `gen=1`, `0` flows/tokens |
| `lumaescommercial-redis-1` | `redis:7.4-alpine@sha256:7f7d30b7...` | `Up (healthy)` | Interno (`6379/tcp:null`) | Cache interna |
| `lumaescommercial-receiver-1` | `lumaescommercial:3c-close-01` | `Up (healthy)` | `{}` | Promovido; `ML_MODE=PREPARACION` |
| `lumaescommercial-api-1` | `lumaescommercial:3c-close-01` | `Up (healthy)` | `{}` | Promovido; `ML_MODE=PREPARACION`; `LUMAES_IDENTITY_REVIEW=''` |
| `lumaescommercial-web-1` | `lumaescommercial:3c-close-01` | `Up (healthy)` | `{}` | Promovido; `ML_MODE=PREPARACION` |
| `lumaescommercial-proxy-1` | `lumaescommercial:3c-close-01` | `Up (healthy)` | `{}` | Promovido; `VerifyClosed rc=0` |
| `lumaescommercial-connector-1` | `cloudflare/cloudflared@sha256:4955524a...` | `Exited (255)` | `{}` | **Túnel no levantado** por detención tras `HALLAZGO-OP-01` |
| `lumaescommercial-egress-1` | `lumaescommercial:3c-close-01` | **`Exited (0)` *(stub no solicitado)*** | `{}` | Creado inadvertidamente por `Up` pre-Egress (`HALLAZGO-OP-01`; `mounts=[]`, conectado a `lumaescommercial_default`) |

## 2. Volúmenes, redes e integridad externa

- **Volúmenes (`10/10` preservados):** `admin`, `apikey`, `pgdata`, `pgkey`, `proxykey`, `receiverkey`, `redisdata`, `rediskey`, `tunnelkey`, `webkey`.
- **`lumaescommercial_egresskey`:** inexistente (`no such volume`).
- **Redes (`11` actuales):** las `10` redes originales (`9` internas + `tunnel_out`) más la red residual `lumaescommercial_default` creada junto con el stub `egress-1` por `HALLAZGO-OP-01`.
- **Integración Mercado Libre:** cuenta **no vinculada**, `0` tokens comerciales, `Client Secret` diferido, `Egress` no aprovisionado, ventas y mensajería deshabilitadas, **`0` nuevas solicitudes reales**.
- **Infraestructura ajena y de laboratorio intacta (`Sección 31`):** `lumaui102` (`healthy`), `lumaaudit155` (`Exited`), `lumaes-manager-test-f03` (`Exited`), laboratorios `lc3*`, `guacamole`, `guacamole-db`, `guacd`, `jboss81`, `postgres18`, `postgres_waiter` y `rem.lumaes.store` completamente intactos.
