# Resumen ejecutivo · F10.2B.3A · Preparación final de la primera autorización OAuth real

**Proyecto:** Lumaes Manager (`D:\Desarrollo\LumaesManager`)  
**Actividad:** F10.2B.3A — Preparación final de la primera autorización OAuth real (solo preparatoria; cero credenciales reales, cero llamadas a Mercado Libre y cero mutaciones sobre `lumaescommercial`)  
**Checkpoint de referencia:** `checkpoint-f10-2b-prepublicacion-comercial` (`d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`)  
**Estado comercial vivo conservado:** `lumaescommercial` en `ML_MODE=PREPARACION`, `CLIENT_DEFERRED` (`CLIENT_EXISTS=false`), `stopped=false`, `generation=1`, `notices=0`, `flows=0`, `permissions=0`, `journal=0`, `api_audit=0`, `sessions=2`, `VerifyClosed` aprobado (`0` puertos publicados), `rem.lumaes.store` y `27` contenedores preexistentes del propietario intactos (`ACTIVE_CONTAINERS=34`).

## Alcance efectivo implementado

1. **Mediador de egreso comercial separado y redes aisladas:**
   - Overrides [`compose.commercial.egress.yaml`](../../../infrastructure/docker/compose.commercial.egress.yaml) y [`compose.commercial.egress.windows.yaml`](../../../infrastructure/docker/compose.commercial.egress.windows.yaml) (`egress_net` internal `10.247.145.160/28`, `egress_wan` sin puertos publicados `10.247.145.176/28`).
   - Servicio `egress` (`lumaescommercial:2a`, `user 1000:1000`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges`, `pids_limit: 96`, `mem_limit: 256m`, TLS mutuo en `:8443` verificando certificado cliente `CN=api` y excluido de `client_secret`, `vault_keys`, `pkce`, `owner_*` y `pg_pass`).
   - Política de egreso cerrada exclusivamente a `POST https://api.mercadolibre.com/oauth/token` (`grant_type=authorization_code` con lista estricta de 6 campos) y `GET https://api.mercadolibre.com/users/me`, con saneamiento estricto de cabeceras salientes (`buildSafeUpstreamHeaders`), rechazo de redirecciones (`3xx`), rechazo de literales IP e IPs no públicas (`createPinnedLookup`) y respaldo de auditoría saneado en `stderr` (`api_audit_fallback`) si PostgreSQL falla tras una petición.

2. **Aprovisionamiento aditivo sin repetir `Provision`:**
   - Subcomandos `add-egress`, `check-egress` y `check-client` en [`provision.cjs`](../../../infrastructure/commercial/provision.cjs) y acciones `AddEgress`, `VerifyEgress` y `VerifyClientSecret` en [`commercial-provision.ps1`](../../../scripts/commercial-provision.ps1), evitando regenerar llaves, marcadores o volúmenes existentes.
   - Esquema SQL aditivo idempotente [`guard_v3.sql`](../../../infrastructure/commercial/guard_v3.sql) (`auth_windows`, función `SECURITY DEFINER` `consume_egress_call` con `pg_advisory_xact_lock(22141)` y `search_path=pg_catalog,public`, y rol mínimo `egress_mediator` con privilegios bloqueados `42501` sobre `flows`, `notices`, `panel_sessions`, `permissions` y `journal`), preservando sin cambios `schema.sql`, `guard.sql` y `guard_v2.sql`.

3. **Autorización puntual acotada y cierre normal no destructivo:**
   - [`oauth.cjs`](../../../infrastructure/commercial/oauth.cjs) soporta el circuito comercial real (`lab=false`, App ID `1932960715884204`, URL fija `https://auth.mercadolibre.com.mx/authorization` ignorando cualquier override de prueba) sujeto a ventana activa en `auth_windows`, consumo único (`token_calls <= 1`, `me_calls <= 1`) y validación estricta de identidad (`identity_missing` / `identity_mismatch`).
   - [`admin.cjs`](../../../infrastructure/commercial/admin.cjs) y [`commercial-control.ps1`](../../../scripts/commercial-control.ps1) incorporan `EgressUp`, `EgressDown`, `OpenAuthWindow` (60–900 s, verifica `check-client` y `check-egress`, nunca reinicia `receiver` ni `postgres`) y `CloseAuthWindow` (`close-auth`: regresa a `ML_MODE=PREPARACION` preservando `stopped=false`, `generation=1` y todos los tokens `held` cifrados en cuarentena sin usar `EmergencyStop`).
   - Corregido además elBUG previo detectado durante pruebas en `TunnelDown`, `EgressDown`, `EmergencyStop` (inclusión de `--profile prepare` junto a `tunnel`/`egress` por `depends_on`), la consulta de vista en [`server.cjs`](../../../infrastructure/commercial/server.cjs) (`ORDER BY (status IN ('returned','exchanging')) DESC, (status='held') DESC, created DESC` compatible con privilegios de columnas del rol `panel`) y el orden de `guardV2`/`guardV3` + sincronización de secuencia `api_audit_id_seq` durante `rehydrate`.

## Resumen de verificación posterior al último cambio funcional

| Comprobación | Resultado observado |
|---|---|
| `docker compose ... config --quiet` (5 manifiestos comerciales) | Aprobado (`COMPOSE_CONFIG_OK`) |
| `lumaescommercial:2a` (`docker compose build provision`) | Compilada (`sha256:1e493daf...`) |
| Suite aislada `b3asynth` + `b3arec` (`test_b3a_stack.ps1`) | **Aprobada (exit 0)**: `AddEgress`, `EgressUp` sin reiniciar `receiver`, `RBAC 42501`, mTLS, `InstallClientSecret` + no sobrescritura, `OpenAuthWindow`, OAuth/Egress/Identidad (10 negativos + feliz), `CloseAuthWindow`, caídas Redis/PG, respaldo + `rehydrate` post-OAuth (`1 6`), `EgressDown` y `EmergencyStop` (`true\|2\|DESHABILITADO\|0`) |
| Suite navegador Chromium real (`run_browser_audit.ps1`) | **14/14** escenarios OAuth/PKCE + receptor (`429` `missing-id`) + `rehydrate` (`0 61 ... 8 flows`) aprobados |
| Controles POSIX (`verify-provision.test.cjs`) | **13/13** aprobados (`PASS repeat` ... `PASS marker`) |
| Compilación, Prisma, Typecheck y Lint (`lumaaudit141`) | `compile`, `migrations 18/18`, `typecheck` y `lint` aprobados (`0` errores) |
| Suite Vitest completa (`lumaaudit141`) | **42/42** archivos · **774/774** pruebas aprobadas (incluye 14 pruebas en `commercial-environment.test.ts`) |
| Escenarios históricos (`lab.mjs test`) | **79/79** aprobados |
| Verificación viva `lumaescommercial` (`VerifyClosed` + SQL + `client`) | `7/7` contenedores en `PREPARACION`, `0` puertos host, `CLIENT_EXISTS=false`, `0` actividad |

> **Observación de limpieza:** Al consultar la inexistencia del volumen `lumaescommercial_egresskey` mediante `docker run -v`, Docker creó el volumen vacío sin etiquetas (`Labels: null`, `0` bytes, `2026-12-17T23:42:51Z`). Conforme a la prohibición de eliminar volúmenes, no se ejecutó `docker volume rm`; queda documentado en [`pendientes.md`](./pendientes.md) para limpieza o recreación antes de `AddEgress` en `F10.2B.3B`.
