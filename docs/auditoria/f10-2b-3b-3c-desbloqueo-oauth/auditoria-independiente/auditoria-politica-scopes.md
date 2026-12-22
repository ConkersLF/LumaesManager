# Auditoría de política de scopes (`validateOAuthScopes` e `identityScope`)

## Reglas efectivas verificadas en [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs)

1. **`validateOAuthScopes(raw)` (líneas 22-31):** sin cambios funcionales respecto a la línea base segura. Exige `read` + `offline_access`, admite `write`, normaliza SP y duplicados clásicos con bandera `duplicate`, y rechaza cualquier otro token con `scope_unexpected`, falta básica con `scope_missing`, saltos/control con `scope_invalid_format`, vacío `scope_empty`, `undefined` `scope_omitted`, no-string `scope_invalid_type` y `> 2048` chars `scope_too_long`.
2. **`identityScope(raw)` (líneas 172-185):**
   - Solo se activa si `strict.reason === 'scope_unexpected'` **y** `process.env.LUMAES_IDENTITY_REVIEW === 'candidate-3c'`.
   - Rechaza duplicados (`if (typeof parsed === 'string' || parsed.duplicate) return strict`).
   - Exige que todo token fuera de `basic` (`read`, `write`, `offline_access`) cumpla:
     - `shape`: `/^urn:([a-z][a-z0-9-]{0,19}):([a-z][a-z0-9-]{0,23}):([a-z][a-z0-9-]{0,47}):\/(read-only|read-write)$/`
     - `match[1] === 'ml'`
     - Ninguno de `match[2], match[3]` coincide con `/(^|-)(mp|mercado-?pago|payments?|admin)(-|$)/`.
   - Resultado cuando cumple: `{ ok: true, restricted: true, canonical: 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED', scopes: [] }`.

## Matriz de verificación independiente (Sección 10)

Comprobado directamente en [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) Test 2 y [`commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts):

| Caso de entrada (con `LUMAES_IDENTITY_REVIEW=candidate-3c`) | Resultado observado | Observación |
| :--- | :--- | :--- |
| Scopes clásicos válidos (`read offline_access`, `read write offline_access`) | `ok: true` clásico (`restricted: undefined`) | Ruta clásica normal sin restricción 3C. |
| URN `ml` compatible sin `read` ni `offline_access` (`urn:ml:demo:alpha:/read-only`) | `ok: true, restricted: true` | **Asimetría verificada:** admite ausencia de `read` y `offline_access` si existe URN `ml` (`refresh_token` sigue exigido en `oauth.cjs:322`). |
| `read` solo / `read write` solo (sin URN y sin `offline_access`) | Rechazado (`scope_missing`) | `identityScope` no rescata `scope_missing`. |
| URN global administrativa (`urn:global:admin:tenant:/read-only`) | Rechazado (`scope_unexpected`) | Bloqueada por `match[1] !== 'ml'` y por token `admin`. |
| Mercado Pago (`urn:mp:pay:x:/read-only`, `urn:ml:mp:test:/read-only`, `urn:ml:demo:mercadopago:/read-only`, `urn:ml:payments:test:/read-only`) | Rechazado (`scope_unexpected`) | Bloqueo correcto para tokens explícitos de MP/payments. |
| Segmentos adicionales (`urn:ml:mktp:orders:sub:/read-only`) / 2 segmentos (`urn:ml:orders:/read-only`) | Rechazado (`scope_unexpected`) | Rechazo estricto por `shape`. |
| Niveles distintos (`urn:ml:mktp:orders:read`) o guion bajo (`urn:ml:mktp:orders_v2:/read-only`) | Rechazado (`scope_unexpected`) | Rechazo estricto por `shape`. |
| Mayúsculas (`URN:ML:demo:alpha:/read-only`) / opacos / mixtos + opaco (`375 + ' extra_token'`) | Rechazado (`scope_unexpected`) | Cualquier elemento no conforme rechaza el conjunto. |
| Permisos duplicados (`urn:ml:demo:a:/read-only urn:ml:demo:a:/read-only` o `read read urn:ml:demo:a:/read-only`) | Rechazado (`scope_unexpected`) | Diferencia frente a ruta clásica que sí normaliza repetidos. |
| Omitido / vacío / control (`\n`) / frontera `2048` vs `2049` | `scope_omitted` / `scope_empty` / `scope_invalid_format` / `2049 -> scope_too_long` | Cumplido íntegramente. |

## Debilidad acotada de lista negativa descriptiva

El patrón `/(^|-)(mp|mercado-?pago|payments?|admin)(-|$)/` excluye segmentos exactos como `admin` o `payments`, pero **no** excluiría compuestos sin guion (como `sysadmin`) ni otros términos sensibles (`billing`, `wallet`, `reputation`, `payout`), por lo que la seguridad del flujo **depende estrictamente de `capabilities: []` en cuarentena y del mediador de rutas**, no de la lista negativa por palabras.
