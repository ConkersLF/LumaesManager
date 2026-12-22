# Recuperación de los servicios comerciales — NO EJECUTADA (Sección 14)

## 1. Estado actual y validación previa del script

**NO EJECUTADA** (pendiente de autorización y recuperación previa de PostgreSQL).

Inspeccionado [`scripts/commercial-control.ps1`](../../../../scripts/commercial-control.ps1):
- `-Action Up -ProjectName lumaescommercial -ExtraComposeFiles @($id3c)` verifica primero `Assert-ControlCompositionParity` (`docker compose config --format json`) garantizando que `provision`, `migrate`, `web`, `proxy`, `receiver`, `api` y `egress` resuelven a `lumaescommercial:3c-identity-remediacion-02` sin activar `LUMAES_IDENTITY_REVIEW`, y luego ejecuta `--profile prepare up -d --wait`. No invoca `provision`, no regenera llaves ni modifica volúmenes.
- `-Action VerifyClosed` comprueba cero `HostPort` publicados, `ML_MODE=PREPARACION`, `APP_ENV=commercial` y paridad de imagen/indicador entre `api` y `egress`.

## 2. Comandos preparados (solo tras autorización expresa)

```powershell
.\scripts\commercial-control.ps1 `
  -Action Up `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)

.\scripts\commercial-control.ps1 `
  -Action VerifyClosed `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

Los servicios `provision` y `migrate` tienen `profiles: [install]` y naturaleza puntual; se validan únicamente los servicios permanentes de `prepare` (`postgres`, `redis`, `api`, `web`, `proxy`, `receiver`) más `connector` tras `TunnelUp`.
