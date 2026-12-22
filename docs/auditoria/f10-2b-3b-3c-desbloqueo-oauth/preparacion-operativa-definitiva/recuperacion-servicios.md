# Recuperación de servicios comerciales (`Sección 17` y `Sección 18`)

## 1. Ejecución controlada de `Up` con `$close3c`

Comando ejecutado bajo autorización del propietario (tras recuperar PostgreSQL y verificar el respaldo nuevo `20261221-recup.box`):
```powershell
.\scripts\commercial-control.ps1 -Action Up -ProjectName lumaescommercial -ExtraComposeFiles @($close3c)
```
- **Resultado del comando:** **`LASTEXITCODE = 1`** (`Error iniciando entorno comercial en PREPARACION`) causado exclusivamente por `container lumaescommercial-egress-1 exited (0)` (`HALLAZGO-OP-01` en `compose.commercial.close-3c.yaml` pre-Egress).
- **Estado efectivo de los `6` servicios comerciales reales:**
  - `lumaescommercial-postgres-1`: `Up (healthy)` (`4dd66e233a81...`, misma instancia).
  - `lumaescommercial-redis-1`: `Up (healthy)` (`redis:7.4-alpine`).
  - `lumaescommercial-receiver-1`: `Up (healthy)` (`lumaescommercial:3c-close-01`).
  - `lumaescommercial-api-1`: `Up (healthy)` (`lumaescommercial:3c-close-01`).
  - `lumaescommercial-web-1`: `Up (healthy)` (`lumaescommercial:3c-close-01`).
  - `lumaescommercial-proxy-1`: `Up (healthy)` (`lumaescommercial:3c-close-01`).
- **Artefactos residuales creados por el bug Compose:** contenedor huérfano `lumaescommercial-egress-1` (`Exited (0)`, `mounts=[]`, `cmd=["node"]`) y red `lumaescommercial_default` (`bridge`, `internal=false`), preservados sin alteración manual mientras se resuelve `HALLAZGO-OP-01`.

## 2. Verificación de estado cerrado (`VerifyClosed`, `Sección 18`)

Se ejecutó `.\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial -ExtraComposeFiles @($close3c)`:
- **Código de salida:** **`0`** (`VERIFYCLOSED_RC=0`).
- **Comprobado en vivo:**
  - `lumaescommercial-api-1`, `web-1`, `proxy-1`, `receiver-1`: `Ports={}` (`0` puertos publicados al host), `Mode=PREPARACION` (`ML_MODE=PREPARACION`, `APP_ENV=commercial`), `LUMAES_IDENTITY_REVIEW` ausente (`''`).
  - `lumaescommercial-postgres-1`, `redis-1`: `Ports={"5432/tcp":null}` / `{"6379/tcp":null}` (solo internos), `Mode=INFRA_INTERNA`.
  - Volúmenes originales `10/10` intactos; `lumaescommercial_egresskey` inexistente; `0` ventanas OAuth activas.
- **Alcance no verificado aún (`VerifyClosed`):** al no existir `egress` aprovisionado ni `guard_v3`, la inspección de simetría `api` ↔ `egress` no aplica todavía.
