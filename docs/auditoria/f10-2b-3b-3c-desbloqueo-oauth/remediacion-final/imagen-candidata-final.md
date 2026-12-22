# Imagen candidata final y huellas reproducibles

## 1. Identidad de la nueva imagen

- **Etiqueta nueva (sin sobrescribir las anteriores):** `lumaescommercial:3c-identity-remediacion-02`
- **ID (Digest SHA-256):** `sha256:78ed501017b120060a298a5f6ea19f01092082c005c82e7b1066e26d1842364a`
- **Imagen base heredada del Dockerfile:** `node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530`
- **Imágenes previas conservadas intactas:**
  - `lumaescommercial:3c-identity-49421b6-01` -> `sha256:3f35dad4850b881e9dce48e17cd5b62a9c3642df3c0158b20b91b4d6bfc7d975`
  - `lumaescommercial:f10-2b-3b-3c-remediacion` -> `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9`
  - `lumaescommercial:2a` -> `sha256:2ca2b9f270df7fc7c8a618af635e47f7ddcdd9ff3c26bc6941776669bcfe4f78`

## 2. Hashes SHA-256 verificados dentro de la imagen y en host Windows

| Archivo | SHA-256 verificado (imagen y host idénticos) | Función |
| :--- | :--- | :--- |
| `admin.cjs` | `f294057250c128e0aef4d03f8e99d2134b650ec12b2fa1d5c198c27bebe5a76d` | Migración, cierre conciliado, `rekey`, `backup`/`verify`/`rehydrate` |
| `common.cjs` | `2ee17267599dcab07eb0d7562594dcbffd548e5d43024b4f0dcdd95ab6b957e8` | Cifrado GCM, llaveros, `loadSecrets`, `parseStrictJson` |
| `egress.cjs` | `990aef0bdd0ee417295d900a2a7a3483f68e3fcea5f27aabac8fca56e32948ad` | Mediador fail-closed, `/__policy_status`, `requirePolicySync`, `parseStrictJson` |
| `healthcheck.cjs` | `bee669d3e2060399734026288cd7d9e2cf057f9609371cf182f44f16ded8659b` | Sonda local de salud |
| `oauth.cjs` | `a1567f8144e6478cbe135ad80265d9a799146a7ff1eb9fb500b76061ca7dfaa9` | Flujo PKCE, simetría pre-canje, rechazo determinístico, `trySealDiagnostic` |
| `provision.cjs` | `72d947187bedbdff7f1f7931cc93db1a426b33f1c1f95d311740e4c4cbe72f74` | Aprovisionamiento y restauración de secretos |
| `receiver.cjs` | `73d9b2218f4189bf195bb645724953ef867d9df02bd86473661ce73c58016b0f` | Ingesta webhook aislada |
| `scope-policy.cjs` | `df1506c0542a4b692673f0e3a582d9cdfa5e2ac5a08f3c49d0257d9bcd505c57` | Política `validateOAuthScopes`/`identityScope`, `getPolicyDescriptor`, `scopes-3c-v1` |
| `scope-review.cjs` | `2ad429494c09a8befbee1786f1816384a6bec1f2eb1af02fd913db8f584afe6a` | CLI diagnóstico `rejected` y `--held` |
| `server.cjs` | `36ccaaeb7b08a43498b2cf2bd4e2368a5ed06d405287457abffe8eb7a7f3592e` | Procesos `web`/`proxy`/`api`/`receiver`/`egress`, mTLS `probeEgressPolicy`, timeouts `8000`/`17000`/`18500` ms |
| `guard.sql` | `725a5cfb5af9c3a7a59140cb81cb5db3ad03e49812ace66549fc3ccaaa162606` | Sin cambios (compatible históricos) |
| `guard_v2.sql` | `46ea44cca0abdfce35e5d670fdad354bae977f58078cd78c5ac1eddcbcae6fe1` | Sin cambios (compatible históricos) |
| `guard_v3.sql` | `1b6cdb44b285b707a4a1965d9b7f77fb181fb7055b0e2da92a585f4a4d37b5f5` | Sin cambios (compatible históricos) |
| `schema.sql` | `2c9696ff782818175c4d210fe877551ec9f58cd6e097fe3edf768d89e04d3dd1` | Sin cambios (compatible históricos) |

## 3. Superposiciones Compose y ausencia de secretos

- **Superposición base coherente (sin activar revisión experimental):** [`infrastructure/docker/compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) (servicios compatibles: `provision`, `migrate`, `web`, `proxy`, `receiver`, `api`, `egress`).
- **Superposición de activación explícita opcional:** [`infrastructure/docker/compose.commercial.identity-3c.review.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.review.yaml) (fija simétricamente `LUMAES_IDENTITY_REVIEW=candidate-3c` en `api` y `egress`).
- **Ausencia de secretos:** El contexto Docker de `infrastructure/commercial/Dockerfile` copia únicamente manifiestos y código fuente limpio (`/workspace/commercial/`), sin `.env`, sin `.box`, sin secretos de `.local` ni certificados comerciales.
