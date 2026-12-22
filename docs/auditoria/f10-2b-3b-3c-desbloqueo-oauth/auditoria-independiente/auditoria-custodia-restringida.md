# Auditoría de custodia cifrada restringida (`held`) (Sección 17)

## Estructura y garantías criptográficas verificadas

Cuando `identityScope` admite una respuesta granular en `LUMAES_IDENTITY_REVIEW=candidate-3c` y `GET /users/me` concuerda exactamente con `b.seller` y `token.user_id`, [`oauth.cjs:353-370`](../../../../infrastructure/commercial/oauth.cjs#L353-L370) ejecuta:

1. **Separación de columna pública/estado:** `flows.status = 'held'`, `flows.scope = 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `flows.identity_id = me.id`, `code = NULL`, `verifier = NULL`.
2. **Sobre cifrado `flows.tokens` (`v2.<kid>` en `common.cjs:197-225`):**
   - Algoritmo `AES-256-GCM` con `IV` de 12 bytes, auth tag de 16 bytes y `kid` versionado.
   - `AAD`: `[b.id, b.seller, b.app, b.lab, callback, grant.generation].join('|') + key + '|' + kid` (incluye instalación, vendedor, aplicación, modo `lab`, URI exacta de callback, generación y hash del `state`, más identificador de llave `kid`).
   - Carga útil cifrada: `policy: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `capabilities: []`, `evidence: summary(raw)`, `inventory: box_3c_v1`, `access`, `refresh`, `expires`.
   - Sobre interno `inventory`: cifrado `v2.<kid>` independiente con binding `[b.id, b.app, b.seller, grant.generation, key].join('|')` y `AAD = 'scopes-3c-v1|' + binding + '|' + kid`, TTL `until = +7 días`.

## Pruebas negativas de manipulación verificadas ([`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) & [`scripts/verify-identity-3c.cjs`](../../../../scripts/verify-identity-3c.cjs))

- **Alteración de etiqueta GCM, ciphertext, `kid` o llave equivocada:** falla cerrado en `openKey()` (`error` / `missing-key`).
- **Alteración de `generation`, `state`, `installation`, `seller`, `callback` o `AAD`:** falla cerrado en `openKey()` y durante `admin.cjs verify` / `rehydrate`.
- **Alteración de metadato externo `flows.scope` (ej. a `'read'`) sin tocar `flows.tokens`:** `admin.cjs verify` (`línea 345`) detecta inconsistencia (`unlocked.policy === marker && row.scope === marker`) y aborta la verificación/rehidratación.
- **Alteración de `capabilities` (`['orders']`) o `evidence` en el sobre sin autorización:** `admin.cjs verify` exige `capabilities.length === 0`, `evidence.version === 'scopes-3c-v1'` y `evidence.ml > 0`, abortando con fallo si se altera cualquier campo (bajo la condición crítica [`HALLAZGO-01`](hallazgos-seguridad.md) de que `migrate` use la imagen candidata y no `:2a`).
- **Conclusión sobre escalado de privilegios:** ningún cambio en metadatos SQL no autenticados ni en la política JSON del panel convierte una credencial restringida en operativa; además, ninguna pieza de lectura operativa consulta `flows` (`ausencia-consumidores-operativos.md`).
