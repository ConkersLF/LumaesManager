# H-01 — Corrección de reproducibilidad y comandos por plataforma

## Archivo actualizado

- [`docs/auditoria/f10-2b-3b-3b-contrato-oauth-granular/preparacion-3c.md`](../preparacion-3c.md#L16-L30)

## Defecto identificado en la auditoría independiente

El comando PowerShell original incluido en `preparacion-3c.md` contenía caracteres corruptos producto de secuencias de escape (`\n` / `\v` literales interpretados en bytes `0x0A`/`0x0B`), impidiendo su copia y ejecución directa en Windows PowerShell 5.1.

## Comando corregido y verificado en Windows PowerShell

```powershell
$env:APP_ENV='testing'
$env:RESOURCE_ENV='testing'
$env:ML_MODE='disabled'

.\node_modules\.bin\vitest.cmd run apps/api/test/commercial-environment.test.ts -t 'F10.2B.3B.3C|clasifica sin habilitar|aísla el inventario|valida estrictamente scopes'
```

## Distinción explícita entre Windows y Linux/POSIX

| Modalidad | Alcance efectivo | Requisitos | Controles preservados |
| :--- | :--- | :--- | :--- |
| **Subconjunto portable en Windows** | `17` pruebas ejecutadas (`passed`) y `31` omitidas (`skipped`) de `48` en [`commercial-environment.test.ts`](../../../../apps/api/test/commercial-environment.test.ts), más `8/8` pruebas en [`oauth-granular-audit-3c.test.ts`](../../../../apps/api/test/oauth-granular-audit-3c.test.ts). | Node.js + pnpm en host Windows (`APP_ENV=testing`, `RESOURCE_ENV=testing`, `ML_MODE=disabled`). | Las pruebas dependientes de Linux/POSIX no se debilitan ni se simulan con mocks en Windows; quedan explícitamente omitidas fuera de POSIX. |
| **Suite completa comercial y de integración en Linux/POSIX** | `48/48` en `commercial-environment.test.ts` y la suite completa Vitest (excluyendo `verify-provision.test.cjs` de ejecución dedicada). | Contenedor Linux con `process.getuid()`, PostgreSQL y Redis de testing (`lumaaudit155`) montando código y pruebas actualizadas. | Se mantienen intactas las aserciones POSIX (`chmod`, permisos de volúmenes, usuario sin privilegios). |
| **Suite dedicada de aprovisionamiento POSIX (`verify-provision.test.cjs`)** | `13/13` controles de aislamiento de archivos y secretos. | Contenedor efímero Linux `--tmpfs --network none` sobre la imagen comercial etiquetada por separado. | Cero flexibilización ni omisión de verificaciones de permisos del sistema de archivos. |

## Garantía conservada

No se eliminó ni debilitó ninguna verificación dependiente de `process.getuid()`, ni se sustituyeron comprobaciones reales de PostgreSQL/Redis/Linux por mocks artificiales.
