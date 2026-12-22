# Decisión de cierre de la remediación (`F10.2B.3B.3C`)

Se emiten las dos decisiones independientes requeridas por la Sección 27:

## A. Decisión técnica de la remediación: **`APROBADA CON OBSERVACIONES`**

**Justificación respaldada por evidencia:**
- Todos los hallazgos técnicos y documentales autorizados para corregirse sin contrato granular oficial (`H-01`, `H-02`, `H-03`, `H-04`, `H-05` y `H-08`) quedaron implementados, aislados y validados después del último cambio funcional:
  - Compilación (`BUILD_EXIT=0`), tipos (`TYPECHECK_EXIT=0`) y análisis estático (`LINT_EXIT=0`).
  - Suite completa Vitest en contenedor Linux `lumaaudit155` montando el código y pruebas remediados: **`45/45` archivos (`827/827` pruebas)**, incluyendo `48/48` en `commercial-environment.test.ts` y `8/8` en `oauth-granular-audit-3c.test.ts`.
  - **`79/79`** escenarios WireMock y ejecución satisfactoria de `monitor.cjs` (`60` efectos concurrentes, `100` ciclos schedule, `errors: 0`, flujo OAuth en Chromium y recuperación tras interrupciones).
  - Imagen comercial etiquetada por separado (`lumaescommercial:f10-2b-3b-3c-remediacion`, `sha256:390fc1c432831d0ce9d350eebbe1167eb44a00676042a0947dd2e9e1070331a9`) con **`13/13` controles POSIX** (`--tmpfs --network none`) sin desplegar sobre producción.
  - Pruebas reales PostgreSQL de rotación `rekey`, respaldo `.box` y `Rehydrate` cerradas satisfactoriamente en sandbox temporal `lumaremed3c` (destruido limpiamente al cerrar).
- **Observaciones activas que motivan el calificativo `CON OBSERVACIONES`:**
  1. **`H-06` (`apps/api/src/market/connection.ts`):** diferido intencionalmente sin modificar el adaptador funcional mientras permanezca pendiente la acreditación oficial de scopes granulares.
  2. **`H-07` (custodia externa privada):** procedimiento documentado en [`instrucciones-custodia-externa.md`](instrucciones-custodia-externa.md), pero pendiente de ejecución física y confirmación expresa del propietario fuera del equipo.
  3. **`60` validaciones visuales generales de UI:** heredadas de la línea base previa al no haberse modificado archivos visuales de `apps/web` (ejecutándose en su lugar la prueba integrada de navegador y concurrencia `monitor.cjs`).

## B. Decisión de autorización comercial: **`NO-GO COMERCIAL`**

- **`F10.2B.3B.3C` NO se declara funcionalmente concluida.**
- Permanecen vigentes todos los bloqueos comerciales y de seguridad:
  - `validateOAuthScopes()` conserva el rechazo estricto ante URN granulares y Mercado Pago.
  - `lumaescommercial` permanece intacto en `PREPARACION`, Generación 1, con Client Secret diferido y sin autorización OAuth vinculada.
  - Sigue pendiente acreditar los literales granulares de Mercado Libre (`F10.2B.3B.3B`), el formulario oficial sigue bloqueado por el requisito del Developer Partner Program, y no se ha ejecutado ni debe ejecutarse un tercer consentimiento real ni consultas externas a Mercado Libre.
