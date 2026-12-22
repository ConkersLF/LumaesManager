# Conciliación de consumo API y tratamiento de errores (Sección 22)

## Cobertura de errores y ausencia de reintentos automáticos

Verificado sobre [`oauth.cjs`](../../../../infrastructure/commercial/oauth.cjs), [`egress.cjs`](../../../../infrastructure/commercial/egress.cjs) y [`commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts) + [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts):

- **HTTP `401`, `403`, `429`, `500`, `timeout` (`3500 ms` en `egress.cjs:435`), JSON malformado y respuesta sobredimensionada (`> 65536` / `> 32768`):** `attempt !== 1` siempre lanza `retry_denied` (`egress.cjs:303`); `oauth.cjs` jamás reintenta tras ningún error (`catch {}` deja `uncertain` o `rejected`), registrándose exactamente `1` llamada externa en transporte y `window_call_limit` para cualquier reintento.
- **Error de identidad en `/users/me` (`identity_missing` / `identity_mismatch`):** retorna `rejected`, `tokens = NULL`. *(Para `user_id` erróneo en `/oauth/token`, ver [`HALLAZGO-03`](hallazgos-seguridad.md)).*
- **Fallo de cifrado/persistencia en custodia o estado `exchanging` huérfano:** ante caída de PostgreSQL antes de `held`, el flujo puede permanecer en `exchanging`; `admin.cjs close-auth` lo transiciona a `uncertain` si `updated < now() - 30s` (`STOP` lo revoca de inmediato). Ningún token se guarda en disco.
- **Fallo de escritura en `api_audit`:** captura excepción SQL y emite JSON estructurado saneado (`api_audit_fallback`) a `stderr` / `memoryAudit` sin credenciales (`egress.cjs:245-251`).

## Clasificación de auditoría API preservada

`egress.cjs` mantiene invariante el principio contable adoptado en `F13.7.1A`:
- **`component = 'egress_mediator' AND http_status IS NOT NULL`:** respuesta externa confirmada por el proveedor.
- **`component = 'egress_uncertain'` (`http_status IS NULL`):** transmisión intentada con resultado de red incierto (p. ej. `upstream_timeout` o corte antes de recibir HTTP).
- **`component = 'egress_blocked'` (`http_status IS NULL`):** denegada localmente antes de abrir socket (`mode_blocked`, `route_denied`, `token_binding_mismatch`, `window_call_limit`, `private_ip_denied`).
- **Regla negativa conservada:** la ausencia de fila en `api_audit` (por corte de energía o fallo simultáneo de BD y logging) no prueba por sí sola ausencia de transmisión externa si `auth_windows.token_calls` o `exchanging` evidencian despacho.
