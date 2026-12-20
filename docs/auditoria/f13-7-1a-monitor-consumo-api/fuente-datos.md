# Fuente de datos y modelo SQL de auditoría

## Correspondencia con `public.api_audit` comercial

La estructura comercial [schema.sql](../../../infrastructure/commercial/schema.sql) define la tabla `public.api_audit` con los campos temporales y de trazabilidad producidos por `oauth.cjs` y `egress.cjs`:

- `id`, `at` (`timestamptz` en UTC), `operation`, `method`, `normalized_path`, `duration_ms`, `http_status`, `block_reason`, `component`, `correlation_id`, `attempt`.

Para replicar ese modelo dentro del laboratorio privado sin alterar producción ni añadir una 19.ª migración de Prisma (prohibida por las guardas de `f131.sql` y `f132.sql`), [f1371a.sql](../../../packages/database/extensions/f1371a.sql) crea en `lumaes_test` la tabla aditiva `public."ApiUsageAudit"` con precondiciones estrictas al momento de instalación:

```sql
current_database() IN ('lumaes_test', 'lumaes_fresh')
AND (SELECT count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL) = 18
AND EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'market_disabled' AND convalidated)
```

## Restricciones de integridad e higiene de datos en DB

| Columna | Restricción SQL | Finalidad |
|---|---|---|
| `environment` | `CHECK (environment = 'testing')` | Impide registrar eventos de otro ambiente en la tabla sintética. |
| `synthetic` | `CHECK (synthetic = true)` | Garantiza identificación explícita como dato de laboratorio. |
| `fixture_key` | `TEXT UNIQUE` | Permite carga idempotente (`ON CONFLICT (fixture_key) DO NOTHING`) sin duplicar filas. |
| `method` | `CHECK (method IN ('GET', 'POST'))` | Limita métodos registrados a operaciones contempladas en auditoría. |
| `normalized_path` | `CHECK (normalized_path ~ '^/[a-zA-Z0-9_/{}-]{0,127}$' AND normalized_path !~ '\?')` | Impide parámetros query y rutas con formato anómalo o caracteres de control. |
| `duration_ms` | `CHECK (duration_ms >= 0 AND duration_ms <= 600000)` | Acota latencias válidas de 0 a 10 minutos. |
| `http_status` | `CHECK (http_status IS NULL OR (http_status BETWEEN 100 AND 599))` | Separa bloqueos/inciertos sin respuesta HTTP de contactos con código HTTP recibido. |
| `block_reason` | `CHECK (block_reason IS NULL OR block_reason ~ '^[a-z0-9_.-]{1,64}$')` | Solo permite códigos simbólicos acotados; impide mensajes libres o secretos. |
| `local_outcome` | `CHECK (local_outcome IS NULL OR local_outcome IN ('accepted','rejected','uncertain','blocked'))` | Permite distinguir rechazo local posterior a `HTTP 200` en filas emparejadas o internas. |
| `component` | `CHECK (component IN ('egress_mediator','oauth','oauth_internal','egress_blocked','egress_uncertain','api_audit_fallback'))` | Preserva la clasificación canónica establecida desde `F10.2B.3B.2A`. |
| `correlation_id` | `CHECK (correlation_id ~ '^[A-Za-z0-9._:-]{4,64}$')` | Trazabilidad técnica truncada en presentación UI (`16` caracteres + `…`). |

## Índices y límite de lectura

- `api_usage_audit_scope_at_idx` sobre `(business_id, installation_id, at DESC, id DESC)`.
- `api_usage_audit_path_method_idx` sobre `(business_id, installation_id, normalized_path, method)`.
- La consulta SQL en `fetchApiUsageReportFromDb` lee un margen temporal `fromUtc - 60 s` a `toUtc + 60 s` (para emparejar pares `egress_mediator` + `oauth_internal` en bordes exactos de fecha) con límite `MAX_SCAN_ROWS + 1` (`5001`) para prevenir escaneos desbordados (`400 window_oversize`).
- **Regla de reserva vs. transmisión:** Tal como documenta [correccion-auditoria-api.md](../f10-2b-3b-2a-remediacion-oauth-real/correccion-auditoria-api.md), el contador transaccional SQL reserva antes del despacho por red; la ausencia de fila en `ApiUsageAudit` / `api_audit` no prueba por sí sola ausencia de transmisión externa si hubo fallo previo de persistencia (`api_audit_fallback`).
