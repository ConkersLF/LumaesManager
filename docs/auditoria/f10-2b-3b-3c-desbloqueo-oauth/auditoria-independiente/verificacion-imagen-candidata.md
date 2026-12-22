# Verificación independiente de la imagen candidata y manifiestos Compose

## Identidad y reproducibilidad de imágenes

Verificación directa mediante `docker image inspect` y `docker run --rm --pull=never --network none`:

| Artefacto | Referencia documentada (`imagen-candidata.md`) | Observado efectivamente | Estado |
| :--- | :--- | :--- | :---: |
| **Candidata** (`lumaescommercial:3c-identity-49421b6-01`) | `sha256:3f35dad4850b881e9dce48e17cd5b62a9c3642df3c0158b20b91b4d6bfc7d975` | `sha256:3f35dad4850b881e9dce48e17cd5b62a9c3642df3c0158b20b91b4d6bfc7d975` | **Coincide** |
| **Base anterior** (`lumaescommercial:f10-2b-3b-3c-remediacion`) | `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9` | `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9` | **Coincide** |
| **Desplegada en `lumaescommercial`** (`lumaescommercial:2a`) | N/A | `sha256:2ca2b9f270df7fc7c8a618af635e47f7ddcdd9ff3c26bc6941776669bcfe4f78` | **Intacta** |

## Correspondencia SHA-256 árbol local vs imagen candidata (`3c-identity-49421b6-01`)

| Archivo (`/workspace/commercial/`) | SHA-256 imagen candidata | SHA-256 árbol local | Base `:remediacion` | Base `:2a` |
| :--- | :--- | :--- | :--- | :--- |
| `admin.cjs` | `02c336a0591cc83f5cc2be27aa6b0b2d65b44afd06d78a80cdd16c1a6f387377` | Coincide | `37199db1...` | `7c2154ce...` |
| `scope-policy.cjs` | `e6b8b2a698d95a29883d28799f7b63942ac92883722690ad936b183e9aa55167` | Coincide | `d12c6fe1...` | `3fc53084...` |
| `scope-review.cjs` | `430d64306a25a3d6d389a063a0259b6b562180dca873271bbe4870ec45f1a823` | Coincide | `430d6430...` | `272b7acc...` |
| `oauth.cjs` | `8d82fafd31f0587cc21d15bfd19ea235f92b671fbe0b7b8f77b44d49ef148bf9` | Coincide | `c1798139...` | `c1798139...` |
| `egress.cjs` | `37aa18d376ca0059ba46c392612e47446aca8e4a395d140044780af598441bd5` | Coincide | `8a6d4bdd...` | `8a6d4bdd...` |
| `common.cjs`, `server.cjs`, `schema.sql`, `guard_v3.sql` | Idénticos a `:2a` y árbol local (`808ce0ba...`, `ddfd6f05...`, `2c9696ff...`, `1b6cdb44...`) | Coincide | Idénticos | Idénticos |

## Variables, usuario y ausencia de secretos en imagen

- `User=1000:1000`, `Node v24.22.3`, historial `docker history` acredita capa final `COPY *.cjs *.sql /workspace/commercial/` sobre `:remediacion` (`2026-12-21T11:10:22-06:00`).
- Env vars incluidas únicamente: `PATH`, `NODE_VERSION`, `YARN_VERSION`, `NEXT_TELEMETRY_DISABLED=1`. Sin `LUMAES_IDENTITY_REVIEW`, sin secretos, sin llaves ni certificados embebidos.

## Evaluación de compatibilidad del overlay `compose.commercial.identity-3c.yaml`

1. **`web`, `proxy` y `receiver` (`lumaescommercial:2a`):** compatibles con `api` candidato porque `server.cjs`, `common.cjs`, `receiver.cjs`, `schema.sql` y `guard_v3.sql` son idénticos byte a byte. Limitación funcional UI: `web` muestra `"Cuenta en cuarentena · Identidad validada"` sin distinguir entre `held` clásico y `held` restringido.
2. **Defecto crítico de despliegue en `migrate` ([`HALLAZGO-01`](hallazgos-seguridad.md)):** [`compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) **no incluye `migrate` ni `provision`**, por lo que `docker compose ... config --images` mantiene **`migrate` en `lumaescommercial:2a`** (`admin.cjs = 7c2154ce...`). En `:2a` faltan `restricted-rekey-disabled`, validación `IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED` / `capabilities: []` en `verify`/`rehydrate` y lectura/recifrado de `scopes-3c-v1`.
3. **Configuración de env:** `compose.commercial.identity-3c.yaml` **no** activa automáticamente `LUMAES_IDENTITY_REVIEW=candidate-3c` en ningún servicio.
