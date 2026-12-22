# Promoción controlada de la imagen candidata `lumaescommercial:3c-close-01` (`Sección 10` y `Sección 17`)

- **Overlay utilizado:** [`compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) sin `-AllowLegacy2A` y sin combinar `identity-3c.review.yaml`.
- **Servicios Node comerciales ya promovidos en `lumaescommercial`:** `api-1`, `web-1`, `proxy-1`, `receiver-1` (y herramientas puntuales `migrate` ejecutadas para `drain-status`, `Backup` y `Verify`) utilizan **`lumaescommercial:3c-close-01`** (`sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde`).
- **Imágenes no Node conservadas sin alteración:** `postgres:18-bookworm@sha256:e742a266...`, `redis:7.4-alpine@sha256:7f7d30b7...` y `cloudflare/cloudflared@sha256:4955524a...` (`connector-1`, aún detenido en `Exited (255)`).
- **Política OAuth activa:** `LUMAES_IDENTITY_REVIEW` permanece ausente (`''` — política clásica estricta `strict-classic`, sin activación experimental).
- **Servicio `egress`:** no aprovisionado ni operativo (`lumaescommercial_egresskey` ausente); el contenedor `lumaescommercial-egress-1` en `Exited (0)` es un stub creado inadvertidamente por `Up` debido a la falta de `profiles: [egress]` en `compose.commercial.close-3c.yaml` (`HALLAZGO-OP-01`).
