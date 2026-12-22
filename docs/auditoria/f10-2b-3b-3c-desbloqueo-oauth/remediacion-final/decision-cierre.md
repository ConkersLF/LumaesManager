# Decisiones formales de cierre

De conformidad con los criterios de aceptación de la Sección 26 y con base exclusivamente en evidencia ejecutada y verificada posterior al último cambio:

## 1. Decisión A — Remediación técnica: **`APROBADA`**

Justificación:
- `HALLAZGO-01` a `HALLAZGO-04`, `HALLAZGO-06`, `HALLAZGO-07` y `HALLAZGO-08` quedan corregidos en código, Compose y scripts PowerShell, verificados mediante `build`/`typecheck`/`lint`, **`46/46` archivos / `837/837` pruebas Vitest** en Linux, **`79/79` WireMock**, **`13/13` POSIX** en la nueva imagen **`lumaescommercial:3c-identity-remediacion-02`**, y laboratorio multi-contenedor mTLS + CLI real `scope-review.cjs --held` + `Rehydrate` completo.
- `HALLAZGO-05` queda mitigado diagnósticamente sin ampliar la elegibilidad OAuth (`validateOAuthScopes`/`identityScope` invariables) y con alternativas A/B documentadas para decisión del propietario.

## 2. Decisión B — Preparación operativa: **`LISTA CON CONDICIONES`**

Condiciones obligatorias antes de considerar operativa la instancia comercial:
1. Confirmación expresa del propietario sobre custodia externa `H-07` (`D:\RespaldosLumaes\` y `C:\Users\Conkers\.lumaes-custodia\`).
2. Ejecución posterior expresamente autorizada de la recuperación controlada de `lumaescommercial` (actualmente detenido con `7` contenedores en `Exited (255)`, `10` volúmenes intactos, sin `egresskey`, sin `Client Secret` instalado y aún en `:2a`).

## 3. Decisión C — Autorización comercial: **`NO-GO COMERCIAL`**

Vigencia invariable:
- Se mantiene `NO-GO COMERCIAL` mientras no exista recuperación controlada verificada, decisión expresa del propietario entre Alternativa A o B sobre scopes granulares (`F10.2B.3B.3B` continúa en `NO-GO`), e instrucción explícita posterior para abrir ventana puntual. Quedan bloqueadas `F10.2B.3B.4`, `F10.2B.4` y `F13.3`.
