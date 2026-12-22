# Recuperación controlada de PostgreSQL (`Sección 14`)

Con autorización expresa del propietario (`Etapa 1`, punto `2`), previa verificación de `lumaescommercial_pgdata`, `lumaescommercial_pgkey`, imagen `postgres:18-bookworm@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35`, desbloqueo de `D:` y respaldo de logs previos en scratch (`pg_prestart_logs.txt`), se inició exclusivamente PostgreSQL reutilizando el contenedor original:

- **Comando ejecutado:**
  ```powershell
  docker compose -p lumaescommercial -f infrastructure\docker\compose.commercial.yaml -f infrastructure\docker\compose.commercial.windows.yaml -f D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.close-3c.yaml --profile prepare up -d --no-deps --no-recreate --wait postgres
  ```
- **Continuidad de contenedor:** ID idéntico antes y después (`4dd66e233a8168244f8bab1bab11ea141fa7711142ee76476339f3e8476ae72b`, `SAME_CONTAINER=True`), `RestartPolicy=no`, sin `initdb` ni sustitución de `pgdata`.
- **Recuperación WAL observada:**
  - `2026-12-22 00:08:34.059 UTC`: `database system was interrupted; last known up at 2026-12-20 21:01:40 UTC`
  - `redo starts at 0/25DFDD0` → `redo done at 0/25DFEA0` (`0.00 s`) → `checkpoint complete` (`lsn=0/25DFED8`) → **`database system is ready to accept connections`**.
- **Estado posterior:** `status=running`, `health=healthy`, cero errores críticos.
