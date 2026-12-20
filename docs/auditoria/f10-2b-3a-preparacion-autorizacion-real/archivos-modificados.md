# Relación de archivos creados y modificados en F10.2B.3A

## 1. Archivos creados

- [`infrastructure/commercial/guard_v3.sql`](../../../infrastructure/commercial/guard_v3.sql): esquema aditivo idempotente con tabla `auth_windows`, función `SECURITY DEFINER` `consume_egress_call`, extensión de `journal_category_check` (`auth_opened`, `auth_closed`, `grant_revoked`) y privilegios mínimos para `egress_mediator`.
- [`infrastructure/docker/compose.commercial.egress.yaml`](../../../infrastructure/docker/compose.commercial.egress.yaml): definición Compose independiente del mediador `egress`, conexión `api -> EGRESS_URL` (`egress_net`), volumen `egresskey` y montaje para `provision`.
- [`infrastructure/docker/compose.commercial.egress.windows.yaml`](../../../infrastructure/docker/compose.commercial.egress.windows.yaml): subredes determinísticas `10.247.145.160/28` y `10.247.145.176/28` para Windows.
- `docs/auditoria/f10-2b-3a-preparacion-autorizacion-real/` (24 informes de auditoría y entrega) y paquete saneado `docs/auditoria/intercambio/f10-2b-3a-preparacion-autorizacion-real.zip`.

## 2. Archivos modificados

- [`infrastructure/commercial/egress.cjs`](../../../infrastructure/commercial/egress.cjs): `buildSafeUpstreamHeaders`, integración `enforceWindowDb` (`consume_egress_call`), motivo `upstream_timeout` / `audit_db_unavailable`, registro saneado `api_audit_fallback` en `stderr` ante caída DB y validación mTLS `allowedPeerCn`.
- [`infrastructure/commercial/oauth.cjs`](../../../infrastructure/commercial/oauth.cjs): soporte acotado `lab=false` con `auth_windows`, URL fija de Mercado Libre, distinción `identity_missing`/`identity_mismatch`, propagación de `windowId` y consumo automático de ventana tras finalizar intercambio.
- [`infrastructure/commercial/common.cjs`](../../../infrastructure/commercial/common.cjs): soporte de rol `egress` y verificación de aislamiento estricto (`isolated`) impidiendo secretos ajenos en `receiver`, `proxy` y `egress`.
- [`infrastructure/commercial/healthcheck.cjs`](../../../infrastructure/commercial/healthcheck.cjs): habilitación de sonda TLS para `'egress'`.
- [`infrastructure/commercial/provision.cjs`](../../../infrastructure/commercial/provision.cjs): comandos `add-egress`, `check-egress` y `check-client`.
- [`infrastructure/commercial/admin.cjs`](../../../infrastructure/commercial/admin.cjs): comandos `upgrade_v3`, `open-auth`, `close-auth`, soporte de 8 tablas (`auth_windows`) en `backup`/`verify`/`rehydrate`, orden corregido de restricciones en `rehydrate` y sincronización de secuencia `api_audit_id_seq`.
- [`infrastructure/commercial/server.cjs`](../../../infrastructure/commercial/server.cjs): servicio HTTPS mTLS para `role === 'egress'`, circuito real `allowRealPunctualAuth` en `api` y `web` condicionado a ventana activa en `auth_windows`, orden de consulta en `panel` compatible con ACL de columnas y etiqueta `window_closed`/`identity_missing`.
- [`scripts/commercial-provision.ps1`](../../../scripts/commercial-provision.ps1): acciones `AddEgress`, `VerifyEgress`, `VerifyClientSecret` y parámetro `-ExtraComposeFiles`.
- [`scripts/commercial-control.ps1`](../../../scripts/commercial-control.ps1): acciones `EgressUp`, `EgressDown`, `OpenAuthWindow`, `CloseAuthWindow`, `-ExtraComposeFiles`, soporte de `egress` en `VerifyClosed` y corrección `--profile prepare` en `TunnelDown`/`EgressDown`/`EmergencyStop`.
- [`apps/api/test/commercial-environment.test.ts`](../../../apps/api/test/commercial-environment.test.ts): 3 pruebas integrales nuevas de regresión `F10.2B.3A` (14 pruebas totales en el archivo).
- [`CHANGELOG.md`](../../../CHANGELOG.md), [`docs/PROJECT_STATUS.md`](../../../docs/PROJECT_STATUS.md) y [`docs/HANDOFF.md`](../../../docs/HANDOFF.md).

> Las `18` migraciones Prisma originales, `f131.sql`, `f132.sql`, `schema.sql`, `guard.sql`, `guard_v2.sql`, `verify-provision.cjs`, `verify-provision.test.cjs`, `compose.commercial.yaml`, `compose.commercial.windows.yaml`, `compose.commercial.tunnel.yaml`, `tunnel.yml` y `scripts/commercial-backup.ps1` permanecieron intactos.
