# Decisiones de cierre de la auditoría independiente (`F10.2B.3B.3C`)

Se emiten las tres decisiones independientes requeridas por la Sección 31:

## A. Auditoría técnica de la candidata: **`APROBADA CON OBSERVACIONES`**

**Fundamento empírico:**
- El mecanismo central de aislamiento de identidad restringida cumple en laboratorio sus garantías de seguridad y custodia:
  - Excepción `LUMAES_IDENTITY_REVIEW=candidate-3c` apagada por defecto; valores ausentes o erróneos conservan el rechazo estricto `validateOAuthScopes()`.
  - Canal mTLS multi-proceso real entre `api` y `egress` acreditado en contenedores aislados (`luma3caudit_iso_113038`), rechazando ausencia de certificado cliente, CA no confiable, `CN` no autorizado (`401 peer_denied`), certificado de servidor erróneo, bearer/correlación alterados, rutas operativas (`route_denied`, `refresh_blocked`) y reinicio del mediador (`token_binding_mismatch`).
  - Cotejo triple de identidad preservando representación textual `> 2^53`, presupuesto SQL `1+1` (`guard_v3.sql`), bloqueo ante `STOP` en vuelo (`stopped=true`), custodia `v2.<kid>` con `capabilities: []`, ausencia de consumidores operativos, bloqueo de `rekey` y recuperación íntegra mediante `Rehydrate` hacia `DESHABILITADO` + `stopped=true`.
  - Pruebas ejecutadas tras la auditoría: `typecheck` (`0`), `lint` (`0`), `112/112` pruebas en `4` archivos Vitest afectados (`52` comercial + `8` remediación + `4` nueva auditoría candidata + `48` market), `13/13` POSIX, `verify-identity-3c.cjs` y `Rehydrate` completo.
- **Observaciones activas:** se documentaron `9` hallazgos (`HALLAZGO-01` a `HALLAZGO-09`) que impiden una aprobación sin reservas.

## B. Preparación para un futuro tercer intento: **`LISTA CON CONDICIONES`**

Para autorizar y ejecutar de manera controlada un eventual tercer intento **deben cumplirse obligatoriamente todas las condiciones imprescindibles previas** (no sustituidas por mejoras diferibles):

### Condiciones imprescindibles previas al tercer intento
1. **Confirmación de `H-07` por el propietario** (custodia externa cifrada y separada de `.box` del 17/20 dic, llaves, túnel y bundle Git).
2. **Recuperación controlada de los 7 contenedores de `lumaescommercial`** ([`plan-recuperacion-comercial.md`](plan-recuperacion-comercial.md)) comprobando recuperación WAL limpia de PostgreSQL, estado vivo en `PREPARACION`, Generación 1, `Client Secret` diferido, `0` puertos al host y continuidad Cloudflare (`HALLAZGO-09`).
3. **Corrección del manifiesto de despliegue (`HALLAZGO-01`):** incluir `migrate` en la superposición candidata aprobada para no ejecutar `Backup`, `Verify`, `Rehydrate` ni `rekey` sobre `lumaescommercial:2a`.
4. **Garantía de simetría de activación (`HALLAZGO-02`):** aplicar y verificar obligatoriamente `LUMAES_IDENTITY_REVIEW=candidate-3c` en **ambos** servicios (`api` y `egress`), incluso en recreaciones de `OpenAuthWindow`/`CloseAuthWindow`, antes de abrir la ventana puntual.
5. **Aceptación expresa del propietario respecto a `HALLAZGO-05`:** riesgo conocido de tercer rechazo si el `scope` real histórico de 375 chars usa guion bajo `_`, `2`/`4` segmentos, `:read`, `global` o repetidos (y limitación HMAC para segmentos `> 32` chars).
6. **Instalación privada previa de `Client Secret` y `AddEgress` (`guard_v3.sql`)** tras aprobación expresa.

### Mejoras técnicas que pueden diferirse a ciclo previo a `GO` operativo (`F10.2B.4`)
- `HALLAZGO-03` (`oauth.cjs:336` reclasificación de `user_id` divergente a `rejected` con diagnóstico).
- `HALLAZGO-04` (bloqueo de claves JSON duplicadas en `oauth.cjs:298` y `egress.cjs:467`).
- `HALLAZGO-06` (lector CLI de inventario dentro de `held` sin exponer tokens y diseño integral de `rekey`).
- `HALLAZGO-07` (definición formal de `CloseAuthWindow` blando `< 30 s` en vuelo) y `HALLAZGO-08` (ajuste timeout mTLS en `server.cjs:148`).

## C. Autorización comercial: **`NO-GO COMERCIAL`**

- Permanece vigente **`NO-GO COMERCIAL`**. Esta auditoría no autoriza modificar `scope-policy.cjs`, realizar un tercer consentimiento real, instalar `Client Secret`, ejecutar `AddEgress`/`Provision`/`Rehydrate`/`rekey` en producción ni avanzar a `F10.2B.3B.4`, `F10.2B.4` o `F13.3`.
