# Recuperación controlada de PostgreSQL — NO EJECUTADA (Sección 12)

## 1. Estado actual

**DETENIDA EN ESPERA DE AUTORIZACIÓN EXPRESA Y CONFIRMACIÓN `H-07`.**

Verificados en solo lectura antes de cualquier arranque:
- El volumen `lumaescommercial_pgdata` existe y está montado en `/var/lib/postgresql` (`rw=True`) en `lumaescommercial-postgres-1` (`postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35`).
- Los últimos logs del contenedor registran checkpoints limpios hasta `2026-12-20 21:01:40 UTC` (`lsn=0/25DFE28`) antes de la detención simultánea externa (`ExitCode=255`).

## 2. Procedimiento exacto preparado para cuando el propietario autorice

Solo tras confirmación expresa de `H-07` y autorización explícita de arranque:

```powershell
$id3c = 'D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml'
docker compose -p lumaescommercial `
  -f infrastructure/docker/compose.commercial.yaml `
  -f infrastructure/docker/compose.commercial.windows.yaml `
  -f $id3c `
  --profile prepare up -d --wait postgres
```

Nota operativa comprobada previamente en `docker compose config`: agregar `$id3c` sobre `postgres` no modifica la imagen fijada (`postgres:18-bookworm@sha256:e742a266...`), las redes ni los montajes `pgdata`/`pgkey`; como alternativa aún más conservadora para arranque puro del contenedor existente sin recreación alguna, podría usarse `docker start lumaescommercial-postgres-1` tras verificar salud. Si PostgreSQL fallara al recuperar WAL o mostrara error crítico: **detener de inmediato**, conservar volúmenes e incidencias, y solicitar autorización antes de cualquier restauración (`Rehydrate`).
