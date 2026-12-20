# F10.2B.3B.2 · Continuidad de servicios comerciales y del propietario

## 1. Continuidad verificada de los 5 servicios base de `lumaescommercial`

Se contrastaron `Id` y `StartedAt` antes de `AddEgress` (Bloque A/B), después de `AddEgress` (Bloque C), después del despliegue selectivo (Bloque D), después de `OpenAuthWindow` (Bloque F) y después de `EgressDown` (Bloque J). **Ninguno de los 5 servicios se detuvo, recreó ni reinició:**

| Servicio | `Id` de contenedor conservado | `StartedAt` conservado (UTC) | Estado final |
|---|---|---|---|
| `postgres` | `b3e548d36d6189753c08cc14188d0bd64472497fef82f9eff81c02ea35124bcd` | `2026-12-17T19:16:19.347397345Z` | `Up 8 hours (healthy)` |
| `redis` | `eb598f4ee636659038d03f088c770c7a980622ea667001e5da92e65b8a6e069d` | `2026-12-17T21:56:55.457701012Z` | `Up 5 hours (healthy)` |
| `receiver` | `a4d8c1823d6ada8c08dcfdefa01752e9f598eb1449a1358f818ecc28c3e1a391` | `2026-12-17T22:38:29.683018433Z` | `Up 4 hours (healthy)` |
| `proxy` | `8c32c7d34897cf0c74bc449fad4aec1ae1408944e4f5acc16c43200cb64317df` | `2026-12-17T22:38:41.076888922Z` | `Up 4 hours (healthy)` |
| `connector` | `20420b6a9d425d8d7ef8e492b9f82866c900de5a9d678ad0f1ef25eec49b9d3a` | `2026-12-17T22:38:46.512488351Z` | `Up 4 hours` (`TUNNEL_REGISTERED_CONNECTIONS=4`) |

- **`api` y `web`:** Permanecen activos y saludables en `PREPARACION` ejecutando la imagen auditada `lumaescommercial:2a` (`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`).

---

## 2. Continuidad de servicios protegidos del propietario

Confirmado intacto mediante `docker ps`:
- `cloudflared`, `guacamole`, `guacamole-db`, `guacd` (`rem.lumaes.store` y servicios de acceso del propietario) continuaron en ejecución sin interrupciones (`Up 13 hours`).
- `lumaf12local-*`, `lumaui102-*`, `lumaes-manager-*`, bloques de red y volúmenes del propietario permanecen intactos sin limpiezas globales ni eliminaciones de volúmenes.
