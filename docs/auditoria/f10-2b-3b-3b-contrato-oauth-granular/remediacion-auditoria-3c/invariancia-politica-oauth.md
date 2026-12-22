# Invariancia de la política OAuth y aislamiento de capacidades

## Política de autorización conservada intacta

Durante toda la remediación se mantuvo invariante [`validateOAuthScopes`](../../../../infrastructure/commercial/scope-policy.cjs) en [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs):
- **Obligatorios clásicos:** `read` y `offline_access` siguen siendo indispensables; su ausencia devuelve `ok: false, reason: 'scope_missing'`.
- **Opcional clásico:** únicamente `write` está permitido adicionalmente; orden arbitrario y duplicados clásicos normalizan de forma determinista con bandera informativa `duplicate: true` (consistencia documental corregida en `H-05`).
- **Rechazo estricto sin excepciones:** cualquier URN granular (`urn:ml:...`), permiso de Mercado Pago (`urn:mp:...` / `URN:MP:...`), variante de segmentos/sufijos o token desconocido devuelve `ok: false, reason: 'scope_unexpected'`.
- **Controles de formato y longitud:** saltos de línea/caracteres de control devuelven `scope_invalid_format`; vacío/espacios `scope_empty`; `undefined` `scope_omitted`; no-string (`null`) `scope_invalid_type`; longitud `2049`+ `scope_too_long`.

## Pruebas comparativas de invariancia (`20` vectores)

Ejecutadas en [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L99-L134), confirmando idéntica salida `ok`, `reason`, `canonical` y `duplicate` respecto al contrato previo a la remediación.

## Separación estricta frente al mediador de egreso y cuarentena

En [`apps/api/test/oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L136-L212) y [`L517-L603`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts#L517-L603) se acreditó además que:
1. **`egress.createMediator({ enforceWindowDb: true })`** ante scopes granulares o de Mercado Pago (`scope_unexpected`) rechaza el flujo sin vincular `tokens` (`row.tokens === undefined`), guarda solo inventario diagnóstico cifrado en `flows.scope`, mantiene `meCalls === 0` y bloquea posteriormente `GET /users/me` con `egress_denied` (`token_binding_mismatch`).
2. **`PREPARACION` permanece cerrada:** tanto `POST /oauth/token` (`authorization_code`) como `GET /users/me` fallan con `egress_denied` (`mode_blocked`).
3. **Capacidad mínima puntual inalterada:** incluso simulando `AUTORIZACION_PUNTUAL`, permanecen bloqueados `refresh_token` (`refresh_blocked`) y todas las rutas operativas/F13 (`route_denied`: `/orders/search`, `/orders/123`, `/shipments/456`, `/shipments/456/orders`, `/items/MLM1`, `/messages/...`, `/billing/invoices`, `/advertising/campaigns`, `/payments/999`, `/publications`, `/missed_feeds`, `/applications/<app_id>`, `/agents/F13`).
4. **El inventario diagnóstico jamás habilita operación:** `presentQuarantineView` devuelve `{ title: 'Error', connectDisabled: true }` aunque `flows.scope` contenga un sobre diagnóstico cifrado válido.
