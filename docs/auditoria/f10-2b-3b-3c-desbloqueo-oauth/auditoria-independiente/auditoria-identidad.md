# Auditoría de autorización de actor y validación efectiva de identidad (Sección 13)

## Cadena de autorización previa al canje (`oauth.cjs`)

Verificada línea por línea sobre [`oauth.cjs`](../../../../infrastructure/commercial/oauth.cjs) y [`server.cjs`](../../../../infrastructure/commercial/server.cjs):

1. **`begin(actor)` (`oauth.cjs:109-167`):** exige `actor.owner === true`, `actor.session === grant.session`, `origin === 'https://manager.lumaes.store'`, `site === 'same-origin'`, `actor.csrf === grant.csrf`, `grant.ticket` (`43` chars base64url), ventana activa en `auth_windows` (`generation` y `seller` coincidentes, `status = 'active'`, `expires_at > now()`), `installation.stopped = false` y `mode === 'AUTORIZACION_PUNTUAL'`, sellando el `code_verifier` (`S256`) y creando registro único en `flows` (`pending`) + `permissions`.
2. **`prepare(params)` (`169-212`):** requiere parámetro único `state` (`43` chars), atómica transición `pending -> returned` con consumo único de clave `prepare:<key>` en Redis (`DEL === 1`) y generación de cookie `__Host-flow` (`HttpOnly; Secure; SameSite=Lax`) ligada a `browser_hash`.
3. **`returned(params, browser)` (`214-268`):** exige coincidencia exacta de cookie `__Host-flow` (`browser_hash`), consumo único en Redis `flow:<key>`, parámetros estrictos de error o `code`, transición atómica única desde `pending` a `returned` (o `rejected`), sellando `code` con PKCE + AAD.
4. **`finish(key, session)` (`270-399`):** reclama exactamente **una** fila en `status='returned'`, vinculada a `session_hash`, `permissions.ticket` vigente, `expires > now()`, `updated > now() - 120s`, `NOT stopped` y `generation` actual (`UPDATE flows SET status='exchanging' ... RETURNING *`). Cualquier repetición posterior falla porque `status` ya dejó `'returned'`.

## Validación estricta de identidad del vendedor

- **Cotejo triple:** `user_id` recibido en `/oauth/token` === `b.seller` (`installation.seller`), `me.id` recibido en `GET /users/me` === `b.seller`, y formato textual estricto `/^[1-9]\d{0,19}$/` preservado mediante `reviver` JSON (`context.source`) sin coerción de punto flotante para identificadores `> Number.MAX_SAFE_INTEGER` (acreditado empíricamente con `9007199254740993123` sin comillas en [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) Test 3).
- **Prohibición de `held` ajeno o inválido:** cualquier `me.id` ausente, no numérico o distinto de `b.seller` establece `outcome = 'rejected'` (`identity_missing` / `identity_mismatch`), con cero persistencia en `tokens` ni `held`.
- **Observación ya documentada ([`HALLAZGO-03`](hallazgos-seguridad.md)):** un `user_id` ajeno devuelto ya en `/oauth/token` (`oauth.cjs:336`) aborta antes de `/users/me` (cero fuga), pero cae en `uncertain` en lugar de `rejected`/`identity_mismatch`.
