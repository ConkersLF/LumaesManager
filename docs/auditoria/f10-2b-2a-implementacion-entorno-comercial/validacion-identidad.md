# F10.2B.2A · Validación de identidad

Implementada dentro de `coordinator.finish` en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) inmediatamente después del canje exitoso y antes de custodiar tokens en cuarentena.

## Reglas verificadas

1. Ejecuta `GET https://api.mercadolibre.com/users/me` con cabecera `Authorization: Bearer <access_token>`, `redirect: 'error'` y sin parámetros de consulta.
2. Preserva `id` y `user_id` como texto mediante reviver con `ctx.source`, evitando pérdida de precisión en enteros de 64 bits.
3. Compara exactamente `me.id === b.seller && token.user_id === b.seller`.
4. **Ante discrepancia:** marca `flows.status = 'rejected'` y `reason = 'identity_mismatch'`, limpia `code` y `verifier`, no cifra ni guarda tokens, deja registro en `journal` y bloquea cualquier conexión.
5. **Ante coincidencia:** cifra el par con `sealKey` (`v2.<kid>`), registra `identity_id = me.id` y deja el flujo en estado `held` (cuarentena) sin activar lecturas de órdenes, publicaciones, envíos ni mensajes.
