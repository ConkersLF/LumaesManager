# Custodia criptográfica de tokens en cuarentena

## 1. Formato e invariantes criptográficas (`common.cjs`)

- **Algoritmo:** `AES-256-GCM` autenticado (`v2.<kid>.<iv_b64url>.<ciphertext_b64url>.<tag_b64url>`).
- **Llavero versionado (`vault_keys`):** clave activa `k1` de 256 bits verificada contra colisiones con `pkce`, contraseñas SQL, Redis y `client_secret` (`validateRing`), enlazada a la base de datos mediante `installation.marker` (`ringMarker(ring, pkce, id)`).
- **Datos autenticados adicionales (`AAD`):** `id|seller|app|lab|https://api.lumaes.store/auth/mercadolibre/callback|generation + key + '|' + kid`, impidiendo trasplantar un sobre cifrado entre instalaciones, vendedores, modos (`lab` vs real), generaciones tras `STOP` ni claves distintas.
- **Carga útil sellada:** `{ access, refresh, expires }`, donde `expires = Date.now() + token.expires_in * 1000`.

## 2. Aislamiento SQL e inaccesibilidad desde componentes ajenos

| Rol / Componente | Acceso a `flows.tokens` | Acceso a `vault_keys` / `pkce` |
|---|---|---|
| `oauth` (`api`) | `SELECT` + `UPDATE` restringido (`tokens`, `kid`, `status`, ...) | Montaje `:ro` en `apikey` |
| `egress_mediator` (`egress`) | **Denegado (`42501`)** | **Prohibido en arranque (`'isolated'`)** |
| `intake` (`receiver`) | **Denegado (`42501`)** | **Prohibido en arranque (`'isolated'`)** |
| `panel` (`web`) | **Denegado (`42501`)** — solo lee `status,reason,identity_id,created,updated,session_hash` | Sin acceso |
| `audit` / `proxy` | **Denegado (`42501`)** / Sin acceso DB | Sin acceso (`'isolated'`) |
| Consumidores F13 / Worker F12 | Sin acceso (base `quarantine` aislada físicamente) | Sin acceso |

La preservación del sobre `v2.k1` y su descifrado tras `CloseAuthWindow` y tras `backup` -> `verify` -> `rehydrate` fueron verificados con datos sintéticos en `b3asynth` y `b3arec`.
