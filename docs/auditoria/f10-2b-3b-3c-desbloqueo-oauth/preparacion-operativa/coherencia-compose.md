# Coherencia de superposiciones Compose y scripts (Sección 8)

## 1. Rutas y huellas verificadas

- **`$id3c`:** `D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml` (`SHA256: C9F2B68E6D53E68E1878D3442B12AC5A2E459C249D773B1EC8E92A4BCA1ED094`)
- **`$rev3c`:** `D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.review.yaml` (`SHA256: 89E19E03BE567E0AA2DD29F85FE2E9DDD12D74A3A0797FB76FC7C71B388F544D`)

## 2. Resolución en seco observada (`docker compose config --format json`)

| Servicio | Con `$id3c` solo | Con `@($id3c, $rev3c)` | Notas de aislamiento |
| :--- | :--- | :--- | :--- |
| `provision` | `:3c-identity-remediacion-02`, `review=""` | `:3c-identity-remediacion-02`, `review=""` | Administrativo puntual (`network_mode: none`) |
| `migrate` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | Administrativo puntual (`backup`, `verify`, `rehydrate`, `rekey`, `close-auth`) |
| `web` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | Panel detrás de proxy/Access |
| `proxy` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | Borde TLS interno |
| `receiver` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | Ingesta webhooks |
| `api` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, **`review=candidate-3c`**, `ML_MODE=PREPARACION` | Coordinador OAuth PKCE |
| `egress` | `:3c-identity-remediacion-02`, `review=""`, `ML_MODE=PREPARACION` | `:3c-identity-remediacion-02`, **`review=candidate-3c`**, `ML_MODE=PREPARACION` | Mediador aislado |
| `postgres` | `postgres:18-bookworm@sha256:e742a266...` | Sin cambios | Digest inmutable |
| `redis` | `redis:7.4-alpine@sha256:7f7d30b7...` | Sin cambios | Digest inmutable |

Durante las etapas iniciales de recuperación solo se debe pasar `-ExtraComposeFiles @($id3c)`, conservando estrictamente la política clásica (`review=""`). No debe usarse `-AllowLegacy2A` para eludir las guardas de paridad.
