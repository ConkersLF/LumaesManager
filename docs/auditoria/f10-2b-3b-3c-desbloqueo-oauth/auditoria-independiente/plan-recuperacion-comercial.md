# Plan de recuperación controlada de la infraestructura comercial (`lumaescommercial`)

**Estado de este documento:** propuesta operativa para aprobación expresa del propietario. **Ningún paso ha sido ejecutado.**

## Condiciones previas obligatorias antes de tocar `lumaescommercial`

1. Confirmación expresa por parte del propietario de **`H-07` (custodia externa)**: copias cifradas verificadas por SHA-256 de `D:\RespaldosLumaes\` y de `C:\Users\Conkers\.lumaes-custodia\` almacenadas en soportes cifrados **separados**.
2. Verificar unidad `D:` desbloqueada (`NTFS OK`), Docker Desktop estable y cero puertos comerciales conflictivos antes de levantar Compose.
3. No crear volúmenes faltantes (`egresskey`) durante la recuperación inicial ni promover la candidata mientras no se resuelvan `HALLAZGO-01` y `HALLAZGO-02`.

## Secuencia controlada de recuperación (sin activar candidata ni OAuth)

1. **Verificación previa estática sin arranque:** confirmar `10` volúmenes existentes (`docker volume ls --filter label=com.docker.compose.project=lumaescommercial`) y ausencia de modificaciones no autorizadas en `infrastructure/commercial/tunnel.yml`.
2. **Arranque controlado de PostgreSQL comercial únicamente:**
   - Levantar solo `postgres` con `compose.commercial.yaml` + `compose.commercial.windows.yaml` (`--profile install up -d --wait postgres`).
   - Revisar `docker logs lumaescommercial-postgres-1` para confirmar recuperación WAL limpia (`database system is ready to accept connections`) sin errores de páginas o corrupción.
3. **Inspección viva de integridad en modo solo lectura / consola cerrada:**
   - Verificar mediante `VerifyClosed` / `migrate` (en imagen estable verificada compatibilizada con esquema existente) que `installation` conserva: `mode = 'PREPARACION'`, `stopped = false`, `generation = 1`, `flows` sin credenciales `held` inesperadas y `api_audit` íntegro.
   - Si se detecta cualquier discrepancia, anomalía WAL o sospecha de alteración, aplicar inmediatamente `EmergencyStop` y rehidratar desde respaldo externo verificado (`H-07`) en almacenamiento nuevo en lugar de forzar el volumen anterior.
4. **Levantamiento del borde privado comercial en `PREPARACION`:**
   - Ejecutar `scripts/commercial-control.ps1 -Action Up` (`redis`, `receiver`, `api`, `web`, `proxy`) con `ML_MODE=PREPARACION`.
   - Ejecutar `scripts/commercial-control.ps1 -Action VerifyClosed` para acreditar `0` puertos publicados al host y `ML_MODE=PREPARACION` en los servicios activos.
5. **Recuperación controlada de Cloudflare Tunnel (`connector`):**
   - Solo si se requiere disponibilidad del panel de cuarentena, ejecutar `scripts/commercial-control.ps1 -Action TunnelUp` (previamente verifica `check-tunnel` + `cloudflared tunnel ... ingress validate`).
   - Confirmar conectividad del túnel (`QUIC`), acceso del propietario a `/integracion/mercadolibre` mostrando estado cerrado/deshabilitado y respuesta `404` en raíces y `/demo`.
6. **Respaldo de comprobación post-recuperación:** si se requiere línea base tras recuperación, generar un nuevo respaldo cifrado verificado sin sobrescribir copias previas (`17` ni `20` de diciembre).
