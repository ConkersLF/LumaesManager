# Custodia de tokens y cuarentena

- **Estado de custodia tras `F10.2B.3B.3`:** **CERO TOKENS CUSTODIADOS (`heldFlows = 0`, `custody = false`)**.
- **Verificación directa en `public.flows`:**
  - Fila 1 (`F10.2B.3B.2`): `status = 'rejected'`, `reason = 'scope_invalid'`, `tokens IS NOT NULL = false`, `code IS NOT NULL = false`, `verifier IS NOT NULL = false`, `scope = null`.
  - Fila 2 (`F10.2B.3B.3`): `status = 'rejected'`, `reason = 'scope_unexpected'`, `tokens IS NOT NULL = false`, `code IS NOT NULL = false`, `verifier IS NOT NULL = false`, `scope = null`.
- **Limpieza de artefactos efímeros:** Tanto `code` cifrado como `code_verifier` PKCE del segundo intento fueron limpiados (`NULL`) en la transición atómica hacia `rejected` (`2026-12-18T03:43:21.148Z`).
- **Ausencia de fallback de custodia:** Cero coincidencias de `oauth_custody_fallback` en logs.

## Asimetría externa/local documentada

Aunque localmente no quedó ningún `Access Token` ni `Refresh Token` custodiado, Mercado Libre respondió **HTTP 200** al canje `POST /oauth/token` a las `2026-12-18T03:43:21.104Z`. Por ello, es posible que el consentimiento autorizado en la cuenta del vendedor figure todavía activo en Mercado Libre sin token utilizable localmente, por lo que **se requiere revocación externa manual por el propietario** antes de cualquier nuevo intento.
