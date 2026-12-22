# Cobertura de pruebas negativas y de seguridad

## 1. Suites actualizadas y reutilizadas

Se reutilizaron íntegramente sin reducir cobertura las `4` pruebas de [`oauth-candidate-audit-3c.test.ts`](../../../../apps/api/test/oauth-candidate-audit-3c.test.ts) (actualizando únicamente las dos aserciones históricas que acreditaban los defectos ya remediados de `oauth.cjs:336` y claves JSON duplicadas, más los nuevos comportamientos esperados en `HALLAZGO-01`–`08`) y se añadieron `2` bloques integrales de pruebas independientes dentro del mismo archivo (totalizando `6` casos extensos en `oauth-candidate-audit-3c.test.ts` + `8` casos en `oauth-granular-audit-3c.test.ts` + `52` casos en `commercial-environment.test.ts`).

## 2. Matriz completa de casos cubiertos (Sección 15)

| Requisito auditado | Ubicación / Caso | Verificación realizada |
| :--- | :--- | :--- |
| Imagen administrativa anterior / Overlay omitido | `oauth-candidate-audit-3c.test.ts` (`HALLAZGO-01`) + `run-e2e-rem02.ps1` | Verifica `lumaescommercial:3c-identity-remediacion-02` en los 7 servicios Node, presencia de guardas en los 3 `.ps1` y rechazo real en `commercial-backup.ps1` / `commercial-control.ps1` cuando falta el overlay |
| Configuración asimétrica (`api` solo / `egress` solo) | `oauth-candidate-audit-3c.test.ts` (Sección 9) + `run-e2e-rem02.ps1` | Falla cerrado con `policy_mismatch`, `upstreamTokenCalls = 0` y `tokenCalls = 0` antes de consumir presupuesto |
| Deriva posterior a recreación | `oauth-candidate-audit-3c.test.ts` (`HALLAZGO-01/02/08`) | `coordPreFail.begin()` detiene antes de `INSERT INTO flows` (`beginInserts = 0`); `drifted.finish()` rechaza antes de `POST /oauth/token` (`finishCalls = 0`) |
| Política incorrecta (`candidate-999`, mayúsculas, etc.) | `oauth-candidate-audit-3c.test.ts` | `rawReviewValid === false`; `egress` rechaza `/__policy_status` con HTTP `409` y `policy_config_invalid` |
| Certificado mTLS incorrecto / CA ajena / CN distinto | `oauth-candidate-audit-3c.test.ts` + `run-e2e-rem02.ps1` | Servidor `startMediatorProcess` real rechaza cert de otro `CN` (`401 peer_denied`), CA ajena o ausencia de certificado cliente |
| Claves JSON duplicadas (raíz, anidadas y escapes Unicode) | `oauth-candidate-audit-3c.test.ts` (`HALLAZGO-03/04`) + `run-e2e-rem02.ps1` | Rechaza `"\u0073cope"+"scope"`, `"meta":{"id":1,"id":2}`, `"id"` duplicado en `/users/me`, y preserva `9007199254740993123` sin comillas |
| Identidad divergente (`/oauth/token` y `/users/me`) | `oauth-candidate-audit-3c.test.ts` + `run-e2e-rem02.ps1` | Ambos producen `outcome='rejected'`, `reason='identity_mismatch'`, `tokens=undefined` y preservan diagnóstico `scope` cifrado |
| Diagnóstico conservado y lector privado `--held` | `oauth-candidate-audit-3c.test.ts` + `oauth-granular-audit-3c.test.ts` + `scope-review.cjs` real en Docker | Abre inventario `held` (`capabilities=[]`, `fullEnvelopeDecryptedInMemory=true`, `identityTail='***3123'`), verifica ausencia total de secretos y rechaza `STOP`, modo distinto, otra generación, caducado y manipulación de `capabilities` |
| Bloqueo de `rekey`, cierre en vuelo, `STOP` concurrente | `oauth-candidate-audit-3c.test.ts` + `run-e2e-rem02.ps1` | Acredita `restricted-rekey-disabled` atómico en Postgres, `inFlightExchanging=1` sin `EmergencyStop`, y bloqueo de custodia tras `STOP` durante `/users/me` |
| Latencia sintética elevada (`> 4500` ms dentro de `8000` ms) y cero reintentos | `oauth-candidate-audit-3c.test.ts` (`4700` ms mTLS) + `run-e2e-rem02.ps1` (`3400` ms) | Completa `attempt=1` una sola vez sin reintentos y rechaza `attempt=2` con `retry_denied` |
| Bloqueo de rutas comerciales adicionales y `F13` | `oauth-candidate-audit-3c.test.ts` + `oauth-granular-audit-3c.test.ts` | Mantiene `route_denied` / `refresh_blocked` / `mode_blocked` sobre ventas, envíos, ítems, mensajes, facturación, pagos, publicidad y `/agents/F13` |
