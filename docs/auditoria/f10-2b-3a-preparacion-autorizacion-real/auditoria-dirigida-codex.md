# Auditoría técnica dirigida a Codex · Cierre de F10.2B.3A

Este documento resume los invariantes verificados y hallazgos resueltos para facilitar la revisión rápida y la continuidad de Codex en `F10.2B.3B`.

## 1. Decisiones de diseño y compatibilidad preservada

1. **`checksum` base intacto en `lumaescommercial`:** No se alteraron bytes de `schema.sql`, `guard.sql` ni `guard_v2.sql`. Todo soporte nuevo para ventanas puntuales y `egress` se encapsuló en [`guard_v3.sql`](../../../infrastructure/commercial/guard_v3.sql) (idempotente) + `admin.cjs upgrade_v3`, conservando plena retrocompatibilidad con `VerifyProvision` (`closed`) y backups v1/v2/v3.
2. **Aislamiento físico de `egress` sin debilitar TLS:** Se mantuvo intacto el filtro DNS `isPublicIp` y la confianza TLS estándar del sistema en `server.cjs egress`. La única verificación cliente admitida en `POST /mediate` es el par mTLS `CN=api` (`allowedPeerCn`).
3. **Separación de roles SQL (`egress_mediator` vs `oauth` vs `panel`):**
   - Durante pruebas reales contra PostgreSQL 18 se detectó un intento inicial del `createMediator` local en `oauth.cjs` de llamar `consume_egress_call` usando el rol `oauth`, el cual carecía de `EXECUTE`. Se resolvió parametrizando `enforceWindowDb` (`true` únicamente en el servicio `egress`, `false` en la instancia coordinadora interna de `oauth.cjs`).
   - En `server.cjs` (`role === 'web'`) una consulta inicial `WHERE generation=$1` chocó con la lista de columnas concedidas a `panel` en `schema.sql`; se reemplazó por ordenación `(status IN ('returned','exchanging')) DESC, (status='held') DESC, created DESC` compatible con el mínimo privilegio vigente.
4. **Corrección operativa en Compose / PowerShell:** `TunnelDown`, `EgressDown` y `EmergencyStop` en `scripts/commercial-control.ps1` incluían solo `--profile tunnel` o `--profile egress`, fallando por `depends_on: proxy` / `depends_on: postgres`; ahora incorporan `--profile prepare` junto al perfil correspondiente.
5. **Orden de DDL en `rehydrate` (`admin.cjs`):** Cuando un respaldo v4 incluye `auth_windows` y filas `auth_opened`/`auth_closed` en `journal`, `guard_v2.sql` debe aplicarse antes del `INSERT`, seguido de `journal_category_check` extendido y `setval` sobre `api_audit_id_seq`.

## 2. Riesgos y limitaciones residuales documentados con transparencia

- **Pendiente menor de volumen vacío:** Durante una sonda de inspección, Docker creó `lumaescommercial_egresskey` con `Labels: null` y `0` bytes (`2026-12-17T23:42:51Z`). Por regla explícita no se ejecutó `docker volume rm`; debe verificarse antes de `AddEgress` en `F10.2B.3B`.
- **Diferencia entre proveedor sintético y Mercado Libre real:** Si Mercado Libre México devolviera en `POST /oauth/token` un `scope` distinto al esperado (`read` y `offline_access`), la comprobación estricta actual en `oauth.cjs` lo marcará `uncertain` sin almacenar el token; se recomienda confirmar en el primer canje real dentro de `F10.2B.3B`.
- **Caducidad temporal de `access_token` (`~6 h`):** El primer enlace OAuth retendrá `{ access, refresh, expires }` cifrado y `refresh_token` seguirá bloqueado en `egress.cjs` hasta autorizar la fase siguiente.
