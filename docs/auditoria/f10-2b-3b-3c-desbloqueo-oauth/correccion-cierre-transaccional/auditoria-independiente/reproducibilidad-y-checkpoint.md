# Conservación de arneses, reproducibilidad y propuesta de checkpoint (`Sección 23`)

## 1. Inventario de arneses y scripts verificados en el árbol

| Archivo | SHA-256 observado | Independencia y estado |
|---|---|---|
| [`scripts/lab-close-3c.cjs`](../../../../../scripts/lab-close-3c.cjs) | `180fe9d049e47c908aa8d99a08775e1c3f1fc1a25b78b18c2e2c79d1527029fc` | Sin rutas privadas ni secretos reales; certificados autogenerados en memoria |
| [`scripts/lab-close-3c.yaml`](../../../../../scripts/lab-close-3c.yaml) | `fdc2312a87dd4e91f88f8f5c78e704c2a21b33c48bd32b2d43a6fb7f0796d30b` | Red `internal: true`, `SYNTHETIC_CLOSE=isolated`, `LAB_POSTGRES` parametrizado |
| [`scripts/run-close-3c.ps1`](../../../../../scripts/run-close-3c.ps1) | `da4328d00912bf51a57800d6f296420e028a2fd5b5253e7b6a1524903152356d` | Requiere únicamente Docker Desktop + imagen Postgres local y conserva almacenamiento tras detener |
| [`scripts/verify-identity-3c.cjs`](../../../../../scripts/verify-identity-3c.cjs) | `680d284a...` | Presente y conservado en `scripts/` |
| [`apps/api/test/oauth-close-audit-3c.test.ts`](../../../../../apps/api/test/oauth-close-audit-3c.test.ts) | Nuevo archivo de auditoría | Añadido exclusivamente en testing (`typecheck=0`, `lint=0`, `4/4` tests en Windows) |

- **Dependencias documentadas para reproducir `run-close-3c.ps1`:** contar con subredes bridge libres en Docker Desktop (las corridas acumuladas conservan contenedores y redes `lc3*`, pudiendo agotar el tope de `31` subredes por defecto sin una limpieza selectiva de redes virtuales ya detenidas, sin tocar volúmenes).
- **Estado Git exacto:** `D:/Desarrollo/LumaesManager`, rama `main` (`## main...origin/main`), `HEAD` en `49421b6`, `11` etiquetas/checkpoints históricos preservados, `18` archivos modificados y `13` rutas sin seguimiento (incluyendo las auditorías previas, overlays `compose.commercial.*.yaml`, arneses `*-close-3c.*` y `oauth-*-audit-3c.test.ts`). **Ningún arnés ni avance posterior a `49421b6` está versionado aún en un nuevo commit.**

## 2. Propuesta de checkpoint local (pendiente de autorización expresa del propietario)

Cuando el propietario autorice consolidar en Git los avances acumulados posteriores a `49421b6` (**sin ejecutar `git add .` ni `git push` sin confirmación**):
- **Incluir explícitamente:**
  - `infrastructure/commercial/` (`admin.cjs`, `common.cjs`, `egress.cjs`, `oauth.cjs`, `scope-policy.cjs`, `scope-review.cjs`, `server.cjs`)
  - `infrastructure/docker/` (`compose.commercial.identity-3c.yaml`, `compose.commercial.identity-3c.review.yaml`, `compose.commercial.close-3c.yaml`)
  - `scripts/` (`commercial-backup.ps1`, `commercial-control.ps1`, `commercial-provision.ps1`, `verify-identity-3c.cjs`, `lab-close-3c.cjs`, `lab-close-3c.yaml`, `run-close-3c.ps1`)
  - `apps/api/test/` (`commercial-environment.test.ts`, `oauth-granular-audit-3c.test.ts`, `oauth-candidate-audit-3c.test.ts`, `oauth-close-audit-3c.test.ts`)
  - `CHANGELOG.md`, `docs/*.md` y expedientes saneados en `docs/auditoria/` (excluyendo explícitamente cualquier secreto y evitando empaquetar `.zip` pesados si el propietario prefiere mantener los ZIP fuera del historial Git o únicamente bajo `docs/auditoria/intercambio/` tras revisar `.gitignore`).
- **Exclusiones obligatorias comprobadas:** `.env*`, `.local`, `*.key`, `*.pem`, `*.crt`, `*.cer`, `*.box`, `*.tar`, `*.bundle`, `admin.private.json`, `*.private.*`, `*KeyLumaes*` y cualquier volcado real.
