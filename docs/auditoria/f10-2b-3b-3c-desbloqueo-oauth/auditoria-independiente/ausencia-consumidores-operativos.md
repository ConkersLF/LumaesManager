# Auditoría de ausencia de consumidores operativos sobre custodia restringida (Sección 18)

## Inspección integral de código y privilegios SQL

Mediante búsqueda directa en `apps/`, `packages/`, `infrastructure/commercial/` y `scripts/`, junto con inspección de [`schema.sql:138-149`](../../../../infrastructure/commercial/schema.sql#L138-L149) y [`guard_v3.sql:69-81`](../../../../infrastructure/commercial/guard_v3.sql#L69-L81), se verificó:

1. **Ausencia de lectura en módulos operativos (`apps/worker`, `apps/api/src`, `packages/`, agentes `F13`, ventas, mensajes, pagos, renovaciones):**
   - Ningún trabajador BullMQ, controlador operativo ni agente `F13` consulta la tabla `public.flows` de `quarantine` ni interpreta `held = cuenta comercial activa`.
   - [`apps/api/src/market/connection.ts`](../../../../apps/api/src/market/connection.ts) (adaptador histórico/testing bajo `lumaes_test`, `H-06`) opera sobre `Prisma.marketConnection` y no accede a secretos ni a `flows` comerciales.
2. **Separación de roles PostgreSQL en `quarantine`:**
   - **`oauth`:** lectura/inserción/actualización acotada en `flows` (incluidos `tokens`, `scope`, `identity_id`) y cierre de `auth_windows` en `finish()`.
   - **`panel` (servicio `web`):** `GRANT SELECT(status, reason, identity_id, created, updated, session_hash) ON flows TO panel`. Carece por completo de `SELECT` sobre `tokens`, `scope`, `code` y `verifier` (`SQLSTATE 42501` acreditado tanto en `verify-identity-3c.cjs` como en `Rehydrate` dentro de `luma3caudit_iso_113038`).
   - **`egress_mediator`:** solo lee columnas mínimas en `installation` y `auth_windows`, inserta en `api_audit` y ejecuta `consume_egress_call`; **cero acceso a `flows`**.
   - **`intake`:** solo ejecuta `preserve(...)` hacia `notices`; sin acceso a `flows`.
   - **`archive`:** `SELECT` en todas las tablas exclusivamente para respaldo cifrado (`admin.cjs backup`).
   - **`audit`:** lectura exclusiva en `journal` y `api_audit`.
3. **Interfaz de cuarentena (`server.cjs:88-96` — única dependencia en `status = 'held'`):**
   - [`presentQuarantineView`](../../../../infrastructure/commercial/server.cjs#L88-L96) evalúa `flow.status === 'held'` e `identity_id === row.seller` para mostrar `"Cuenta en cuarentena · Identidad validada"` o `"Cuenta en cuarentena"`, manteniendo siempre **`connectDisabled: true`**.
   - *Observación documentada:* `presentQuarantineView` no inspecciona ni distingue un `held` clásico respecto de un `held` restringido (`IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`), porque `panel` no tiene acceso a `flows.scope`. Mientras no existan consumidores operativos en `quarantine`, no supone exposición de tokens, pero cualquier futuro consumidor operativo futuro **deberá exigir verificación explícita del sobre `tokens` (`policy`, `capabilities`) y autorización SQL específica, nunca confiar únicamente en `status = 'held'`**.
