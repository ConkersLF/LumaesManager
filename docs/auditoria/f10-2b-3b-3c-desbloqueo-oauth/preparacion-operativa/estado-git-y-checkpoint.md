# Estado de Git y propuesta de checkpoint reproducible (Secciones 5 y 6)

## 1. Estado observado en `D:\Desarrollo\LumaesManager`

- **Raíz efectiva:** `D:/Desarrollo/LumaesManager`
- **Rama activa:** `main` (`## main...origin/main`)
- **HEAD efectivo:** `49421b6` (`test(oauth): preparar F10.2B.3B.3C y validar regresión completa de 819 p`)
- **Checkpoints históricos preservados (`11/11`):**
  `checkpoint-f02-estable`, `checkpoint-f04-seguridad`, `checkpoint-f06-integracion-oauth`, `checkpoint-f08-adaptador-comercial`, `checkpoint-f10-2a-frontend-comercial`, `checkpoint-f10-2b-prepublicacion-comercial` (`d663daf`), `checkpoint-f10-monitoreo-comercial`, `checkpoint-f11-5-frontend-automatizacion`, `checkpoint-f11-automatizacion-personalizacion`, `checkpoint-f12-frontend-personalizaciones`, `checkpoint-f12-gestion-personalizaciones`.
- **Verificación de exclusión sensible (`git ls-files`):** `0` coincidencia con `.env`, `.box`, `.key`, `.crt`, `.cer`, `.pem`, `.tar`, `.bundle`, `admin.private` o `.local/`.

## 2. Conjunto exacto de cambios propuestos para revisión del propietario

### Archivos modificados (`18`)
- Código comercial (`7`): `infrastructure/commercial/{admin,common,egress,oauth,scope-policy,scope-review,server}.cjs`
- Scripts PowerShell (`3`): `scripts/commercial-{backup,control,provision}.ps1`
- Pruebas y documentación de auditoría (`2`): `apps/api/test/commercial-environment.test.ts`, `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md`
- Documentación raíz (`6`): `CHANGELOG.md`, `docs/{HANDOFF,PROJECT_STATUS,ROADMAP,SECURITY,TESTING}.md`

### Archivos/directorios nuevos (`8` rutas en árbol de trabajo, excluyendo `.local/` y arneses scratch)
- `infrastructure/docker/compose.commercial.identity-3c.yaml`
- `infrastructure/docker/compose.commercial.identity-3c.review.yaml`
- `apps/api/test/oauth-candidate-audit-3c.test.ts`
- `apps/api/test/oauth-granular-audit-3c.test.ts`
- `scripts/verify-identity-3c.cjs`
- `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/auditoria-independiente-3c/`
- `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/remediacion-auditoria-3c/`
- `docs/auditoria/f10-2b-3b-3c-desbloqueo-oauth/` (incluida esta carpeta `preparacion-operativa/` y los ZIP en `docs/auditoria/intercambio/`)

> [!WARNING]
> **Prohibido usar `git add -A` indiscriminado:** seleccionar explícitamente únicamente rutas revisadas del repositorio. No se creó ningún commit ni etiqueta y no se ejecutó `git push`.

## 3. Comando propuesto de checkpoint local (solo tras autorización expresa)

Sugerencia de nombre local tras revisión y exclusión de `.local/`:
- Commit de consolidación en `main` con `git add -- ...` explícito (sin `.local/`, sin `.env`, sin `.box`, sin llaves) + etiqueta local sugerida `checkpoint-f10-2b-3b-3c-preoperacion`.
- Mientras exista la observación de [`conciliacion-consumo-api.md`](conciliacion-consumo-api.md) sobre `CloseAuthWindow`, este checkpoint documentaría el estado previo a la corrección de cierre seguro antes de cualquier ventana real.
