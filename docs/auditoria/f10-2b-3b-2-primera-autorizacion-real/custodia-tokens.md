# F10.2B.3B.2 · Estado de custodia de tokens

- **Tokens locales (`Access Token` y `Refresh Token`):** **NINGUNO custodiado (`held = 0`, `flows.tokens IS NULL`).**
- **Estado de la fila única en `public.flows`:** `status = 'rejected'`, `reason = 'scope_invalid'`, `code = NULL`, `verifier = NULL`, `tokens = NULL`, `kid = NULL`, `scope = NULL`, `identity_id = NULL`.
- **Fila en `public.permissions` (`count = 1`):** Corresponde estrictamente al registro interno del ticket de inicio (`/start` en `oauth.cjs:158`) vinculado por llave foránea al flujo ahora rechazado; no representa permisos activos ni credenciales en Mercado Libre.
- **Material criptográfico y secretos en volúmenes:**
  - `/keys/api/client` (Client Secret real): conservado intacto (`CLIENT_SECRET_OK`).
  - `/keys/egress/*` y rol `egress_mediator`: conservados intactos (`EGRESS_FILES_OK`).
  - Anillo `vault_keys` y `pkce`: conservados intactos sin regenerar claves ni repetir `Provision`.

> [!WARNING]
> **Desincronización externa posible (Sección 26):** Debido a que `POST https://api.mercadolibre.com/oauth/token` respondió **`HTTP 200` real** desde Mercado Libre a las `2026-12-18T03:03:19.320Z`, es altamente probable que exista una vinculación/autorización activa en el lado de Mercado Libre sin tokens utilizables en la cuarentena local. El propietario debe revocar **`Lumaes Manager`** desde *Mercado Libre → Mi cuenta → Seguridad → Aplicaciones conectadas* antes de cualquier reintento futuro.
