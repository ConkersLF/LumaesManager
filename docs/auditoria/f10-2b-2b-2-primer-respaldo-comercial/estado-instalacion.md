# Estado de la instalación comercial (`lumaescommercial`)

**Fecha de comprobación**: posterior al último cambio funcional de F10.2B.2B.2 (`2026-12-17`).  
**Procedimiento utilizado**: inspección de solo lectura con `VerifyProvision`, `docker ps`, `docker volume ls` y consultas SQL `SELECT` en `quarantine`.

## 1. Contenedores y exposición de red

| Recurso | Estado efectivo | Puertos publicados al host | Observación |
|---|---|---|---|
| `lumaescommercial-{postgres,redis,api,web,receiver,proxy}-1` | `running`, `Up` (`healthy`) en `--profile prepare` (`~146 MiB` RAM totales) | **Ninguno** (`5432/tcp` y `6379/tcp` internos únicamente; `VerifyClosed` OK) | Sonda HTTPS TLS sobre `lumaescommercial_edge` como UID `65532`: `401` panel, `403` `prepare`/`callback`, `400` webhook ajeno, `404` `demo`/`/lab` |
| `connector` (`cloudflared`) | Detenido / no desplegado (`--profile tunnel` reservado) | Ninguno | A la espera de creación de túnel por el propietario (`InstallTunnelJson` + `TunnelUp`) |
| Contenedores preexistentes del propietario | `27` activos | Conservados intactos | `rem.lumaes.store` (`cloudflared`), `guacamole`, `guacd`, `guacamole-db`, `lumaf12local-*`, `lumaes-manager-*`, `lumaui102-*`, `lumaf06*`, `jboss81`, `pgadmin`, `postgres_waiter`, `postgres18` |
| **Total de contenedores activos en host** | **`33`** (`27` propietario + `6` `lumaescommercial` prepare) | Sin conflictos (`0` puertos host comerciales) | `lumaaudit141` y `lumb2aprivate` detenidos con sus volúmenes conservados |

## 2. Volúmenes persistentes existentes

Se verificaron los `9` volúmenes aprovisionados para `lumaescommercial`:

- `lumaescommercial_pgdata`
- `lumaescommercial_pgkey`
- `lumaescommercial_rediskey`
- `lumaescommercial_admin`
- `lumaescommercial_webkey`
- `lumaescommercial_proxykey`
- `lumaescommercial_apikey`
- `lumaescommercial_receiverkey`
- `lumaescommercial_tunnelkey`

(`lumaescommercial_redisdata` se inicializará automáticamente bajo demanda al levantar `--profile prepare`; Redis opera sin persistencia en disco `--save "" --appendonly no`).

## 3. Verificación no destructiva (`VerifyProvision`)

La ejecución de `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/commercial-provision.ps1 -Action VerifyProvision` devolvió código `0`:

```text
POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK
READ_ONLY_OK SCHEMA_GUARD_OK ROLES_OK PREPARACION STOP=false GENERATION=1 CLIENT_DEFERRED ZERO_ACTIVITY
```

## 4. Estado lógico de PostgreSQL (`quarantine`)

| Métrica consultada (solo lectura) | Valor efectivo observado |
|---|---|
| Bases existentes en el clúster | `postgres`, `quarantine`, `template0`, `template1` (**cero bases huérfanas `restore_*`**) |
| Tamaño total de `quarantine` | `8271551` bytes (`8078 kB`) |
| Tablas en esquema `public` | `7` (`installation`, `flows`, `notices`, `journal`, `permissions`, `panel_sessions`, `api_audit`) |
| Esquemas en `quarantine` | `archive`, `audit`, `commercial_ddl`, `intake`, `oauth`, `panel`, `public` |
| Roles SQL comerciales | `commercial_ddl`, `oauth`, `intake`, `panel`, `audit`, `archive` |
| `installation.mode` | `PREPARACION` |
| `installation.stopped` | `false` (`f`) |
| `installation.generation` | `1` |
| `notices` / `flows` / `permissions` / `journal` / `panel_sessions` / `api_audit` | `0` / `0` / `0` / `0` / `0` / `0` |
| `Client Secret` / `tunnel.json` / Tokens OAuth | Diferidos / Ausentes / Cero |

**Interpretación de seguridad**: `stopped=false` con `mode=PREPARACION` y `CLIENT_DEFERRED` indica una instalación limpia y lista para respaldo inicial, **no** habilitación de tráfico ni autorización OAuth; todo egreso comercial y OAuth real permanece bloqueado.
