# F10.2B.3B.2 · Despliegue selectivo de la imagen auditada (Bloque D)

## 1. Imagen desplegada

- **Tag / Digest auditado:** `lumaescommercial:2a` -> `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (`Created=2026-12-18T00:58:52.19404729Z`).

---

## 2. Ejecución del despliegue selectivo en `PREPARACION`

1. **`EgressUp`:** Creó las redes aisladas necesarias (`lumaescommercial_egress_net`, `lumaescommercial_egress_wan`), inició `lumaescommercial-egress-1` (`healthy`) y recreó `lumaescommercial-api-1` en `ML_MODE=PREPARACION` sin reiniciar `receiver` ni `postgres`.
2. **Recreación selectiva sin dependencias (`--no-deps --force-recreate`):**
   ```powershell
   docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api web
   ```
3. **`VerifyClosed`:** Confirmó `0` puertos publicados al host y `ML_MODE=PREPARACION` / `INFRA_INTERNA`.
4. **Identificadores verificados antes de abrir Bloque F:**
   - `/lumaescommercial-egress-1`: `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (`StartedAt=2026-12-18T02:58:36.393978132Z`)
   - `/lumaescommercial-api-1`: `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (`StartedAt=2026-12-18T02:58:49.865303502Z`)
   - `/lumaescommercial-web-1`: `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (`StartedAt=2026-12-18T02:58:55.039786502Z`)
5. **Preservación de los otros 5 servicios:** `postgres`, `redis`, `receiver`, `proxy` y `connector` conservaron sus mismos `Id` y `StartedAt`. (`receiver` y `proxy` permanecen en `sha256:dce3dbb91591...` conforme al alcance del despliegue selectivo).
