# Pendientes al concluir la auditoría independiente (`F10.2B.3B.3C`)

## 1. Bloqueos externos del propietario (`NO-GO COMERCIAL`)
1. **Canal oficial en Mercado Libre Developers:** el formulario bajo *Productos → Autenticación y autorización* exigió certificación del *Developer Partner Program*, por lo que **no se envió la consulta ni existe ticket abierto**. Confirmar un canal oficial habilitado para la App `1932960715884204` y obtener el listado literal de tokens `scope` de los `375` caracteres (incluyendo `GET /users/me`, `offline_access`, relación clásicos/granulares y exclusión explícita de `urn:mp:`).
2. **Custodia externa fuera del equipo (`H-07`):** copiar a medio cifrado externo / gestor de contraseñas los archivos de `C:\Users\Conkers\.lumaes-custodia\` y separar la credencial JSON de túnel de las llaves de `.box`.

## 2. Pendientes técnicos diferidos hasta autorización expresa (sin ejecutar en esta auditoría)
1. Corregir comando PowerShell roto y advertencia POSIX en `docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md` (`H-01`) y título ambiguo en `commercial-environment.test.ts:699` (`H-05`).
2. Endurecer `scope-policy.cjs` (`H-02` fuga de fragmentos/subcadenas en `excluded`, `excluded = []` por defecto, `H-03` orden `malformed` vs `urn:mp:` en `summary()`) y `admin.cjs`/`scope-review.cjs` (`H-04` tratamiento de `flows.scope` en `rekey` y filtro `f.scope IS NOT NULL`) cuando se apruebe modificar código comercial.
3. Definir explícitamente la política futura ante tokens clásicos repetidos (`aceptar con normalización` vs `rechazar`) y alinear `apps/api/src/market/connection.ts` para caracteres `/` en URNs (`H-06`) antes de `F10.2B.4`.
4. Sincronizar los conteos `819` + `6` (`825` en `45` archivos Vitest) en futuras actualizaciones completas de regresión y resolver el `404` menor de `/favicon.ico` en testing web.
5. Mantener en **`NO-GO`**: `F10.2B.3B.3C` (desbloqueo funcional), `F10.2B.3B.4`, `F10.2B.4` y `F13.3` pausada.
