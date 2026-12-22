# Verificación de la imagen candidata `lumaescommercial:3c-close-01`

Se comprobó la identidad efectiva, integridad de archivos internos, usuario de ejecución, entorno y preservación de imágenes base mediante inspección directa sin reconstruir ni sobrescribir artefactos existentes.

## 1. Identidades Docker verificadas

| Etiqueta | Identificador observado (`docker image inspect`) | Estado |
|---|---|---|
| `lumaescommercial:3c-close-01` | `sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde` | Coincide con la especificación |
| `lumaescommercial:3c-identity-remediacion-02` | `sha256:78ed501017b120060a298a5f6ea19f01092082c005c82e7b1066e26d1842364a` | Base previa intacta y preservada |
| `lumaescommercial:2a` | Preservada (`api`/`web`/`proxy`/`receiver` detenidos) | Sin sobrescritura ni eliminación |

## 2. Correspondencia SHA-256 árbol local ↔ contenedor

| Archivo en `/workspace/commercial/` | SHA-256 verificado (host e imagen) | Estado respecto a `remediacion-02` |
|---|---|---|
| `admin.cjs` | `1b5d8de40ed03320848664f5081a55b7e2fc3af37e264b82992cae6efa353c9c` | Modificado por Codex (cierre transaccional) |
| `oauth.cjs` | `fbcb320497b4b9b4735a4f918afeabc31f6a8dc64ac8be1017e7855c9a9d09fa` | Modificado por Codex (reclamo CTE `flow:`) |
| `egress.cjs` | `f7d67d91a3fce07b08bfbbb8568bfd7e37637800b27ec95dd6169b139416fac8` | Modificado por Codex (correlación SQL `$6`) |
| `server.cjs` | `6d19bc8a6f267477530718c8c3f118995d376a362911372164977f22a6e1bae1` | Modificado por Codex (comando `drain-status`) |
| `scope-policy.cjs` | `df1506c0542a4b692673f0e3a582d9cdfa5e2ac5a08f3c49d0257d9bcd505c57` | Invariante |
| Resto de `14` archivos `.cjs`/`.sql` | `14/14` coincidentes con el disco local | Sin deriva ni secretos incorporados |

## 3. Higiene y no activación por defecto

- `User=1000:1000`, `Env` limpio (`PATH`, `NODE_VERSION=24.22.3`, `YARN_VERSION=1.22.22`, `NEXT_TELEMETRY_DISABLED=1`).
- Ausencia total de variables `LUMAES_IDENTITY_REVIEW`, `Client Secret`, certificados privados o archivos `.env` dentro de la imagen.
- Como la guarda de `commercial-control.ps1` valida por etiqueta textual (`$parity.Image -cne 'lumaescommercial:3c-close-01'`), cualquier promoción comercial futura deberá confirmar previamente el digest exacto `sha256:05f0b7d4...` mediante `docker image inspect` y verificar paridad simétrica de contenedores activos.
