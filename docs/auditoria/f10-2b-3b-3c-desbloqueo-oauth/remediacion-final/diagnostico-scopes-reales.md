# Diagnóstico de scopes reales y riesgo del tercer intento (`HALLAZGO-05`)

## 1. Política operativa conservada sin cambios

Se mantuvo estrictamente inalterada la elegibilidad OAuth en [`scope-policy.cjs`](../../../../infrastructure/commercial/scope-policy.cjs):
- `validateOAuthScopes()`: exige `read` y `offline_access` (con `write` opcional) bajo contrato clásico.
- `identityScope()`: únicamente activa con `LUMAES_IDENTITY_REVIEW=candidate-3c` cuando la política estricta devolvió `scope_unexpected`, aceptando únicamente tokens clásicos y URN `^urn:ml:[a-z0-9-]+:[a-z0-9-]+:/read-(?:only|write)$` (segmentos `<= 32` chars, en minúsculas, sin duplicados, sin `mp`/`mercado-pago`/`payments`/`admin`). Ninguna variante añadida al inventario diagnóstico amplía permisos aceptados.

## 2. Mejoras diagnósticas seguras implementadas (`scopes-3c-v1`)

1. **`summary()` ampliado (no sensible, apto para evidencia cifrada en `held` y logs agregados):**
   Mantiene todas las métricas anteriores (`version: 'scopes-3c-v1'`, `ml`, `admin`, `mp`, `other`, `malformed`, `opaque`, `ro`, `rw`, `ml_variant`, `urn_variant`, `case_variant`, `mp_indicator`) y añade indicadores estructurales agregados sin literales: `has_underscore`, `has_upper`, `max_token_length`, `segment_counts` y `suffix_variants`.
2. **Conservación acotada en `variants` dentro de `inventory()` (`isSafeDiagnosticVariant`):**
   - `names` sigue estrictamente limitado a tokens válidos según `shape`.
   - El campo aditivo `variants` conserva literales URN no estándar (por ejemplo guiones bajos `orders_v2`, segmentos `> 32` y hasta `80` chars, `2` o `4` segmentos o namespaces `urn:global:...`) **solo cuando** se descarta riesgo sensible:
     - Excluye cualquier coincidencia con `excluded` (cliente/tokens/code/verifier y sus fragmentos `>= 6`).
     - Excluye valores con sintaxis ajena (`!diagVariantUrn`), `urn:mp:` o indicadores `mp`/`mercadopago`/`payments`, dígitos continuos `>= 6`, y entropía alta sospechosa de token disfrazado (`>= 20` caracteres con baja proporción alfabética, p. ej. cadenas hexadecimales/base64url en segmentos).
   - Cualquier elemento excluido se mantiene **exclusivamente en `fingerprints` (HMAC-SHA256 irreversible)** e incrementa `minimized`.

> [!NOTE]
> Como toda heurística, `isSafeDiagnosticVariant` no puede demostrar matemáticamente que todo texto sintáctico carezca de secreto; por ello mantiene el rechazo estricto por entropía, dígitos, exclusiones y familia de pagos, priorizando minimización de exposición frente a legibilidad cuando hay ambigüedad.

## 3. Riesgo residual ante un eventual tercer consentimiento

- **Permisos históricos desconocidos:** En el segundo intento real (`2026-12-19`), Mercado Libre devolvió `scope` de `375` caracteres sin que el valor literal pudiera conservarse tras el formateo. Sigue sin acreditación oficial literal ante DevCenter (bloqueado por requerir certificación de *Developer Partner Program*).
- **Alternativas para decisión posterior del propietario (ninguna ejecutada ahora):**
  - **Alternativa A (menor cambio, recomendada para evaluación posterior):** Si se reabre recuperación comercial y se autoriza un tercer intento con la gramática `candidate-3c` vigente, el inventario enriquecido ya permitirá recuperar variantes URN ML/globales seguras (`variants`), métricas estructurales completas y diagnósticos también en rechazos `identity_mismatch`/`token_invalid`/`response_invalid`. Riesgo: si Mercado Libre emite URN ML legítimas de 2/4 segmentos o con `_` o `urn:global:`, el tercer intento seguirá rechazando `scope_unexpected` (fallando cerrado, pero ahora dejando evidencia legible en `scope-review.cjs` salvo que sea de alta entropía/`mp`).
  - **Alternativa B (ampliación controlada de elegibilidad para identificación):** Requeriría decisión arquitectónica separada y autorización expresa antes de permitir guiones bajos o segmentos adicionales en `identityScope`, sin afectar nunca a las rutas permitidas del mediador (`POST /oauth/token` y `GET /users/me`).
