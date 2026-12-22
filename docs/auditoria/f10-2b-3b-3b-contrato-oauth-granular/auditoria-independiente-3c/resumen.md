# Auditoría independiente de la preparación sintética `F10.2B.3B.3C` · `2026-12-20`

- **Agente auditor:** Antigravity (revisión técnica independiente de `49421b6` y estado comercial recuperado).
- **Decisión A — Auditoría técnica:** **`APROBADA CON OBSERVACIONES`**
- **Decisión B — Autorización comercial:** **`NO-GO COMERCIAL`** *(F10.2B.3B.3C sigue sin implementación ni desbloqueo funcional)*

## Síntesis ejecutiva

1. **Integridad de código y contención comercial:** se comprobó que `49421b6` no modificó `scope-policy.cjs`, `oauth.cjs`, `egress.cjs`, `guard_v3.sql`, `admin.cjs` ni código productivo (SHA-256 idéntico en repo e imagen `lumaescommercial-api-1`). La instalación viva `lumaescommercial` permanece en `ML_MODE=PREPARACION` (`7/7` contenedores, `0` puertos publicados, `Client Secret` diferido, `egress` no desplegado, `4` conexiones QUIC en túnel, sin consentimiento OAuth ni regresión al estado histórico previo al formateo).
2. **Evaluación crítica de los 8 casos de Codex:** confirman diferenciación nominal de dos cadenas sintéticas `shape` de `375` caracteres con `summary` idéntico y rechazos unitarios sobre `validateOAuthScopes()`, pero **no** cubrían flujo end-to-end en `egress.createMediator(enforceWindowDb: true)`, `scope_missing` en `oauth.cjs`, frontera exacta `2048`/`2049`, fuga por fragmentos parciales en `excluded`, manipulación binaria `v2.kid`, pérdida de diagnóstico tras `rekey`, ni prueba integrada de imposibilidad de usar `flows.scope` como autorización.
3. **Hallazgos relevantes identificados (`H-01` a `H-08`):** comando PowerShell corrupto en `preparacion-3c.md` (`H-01` + requisito POSIX en `commercial-environment.test.ts`), vulnerabilidad a fragmentos/subcadenas de secretos y omisión de default en `excluded` (`H-02`), ceguera de `shape` ante URNs fuera de 3 segmentos y asimetría `urn:mp:` en `summary()` (`H-03`), `rekey` que no recifra `flows.scope` y falta de filtro `IS NOT NULL` en `scope-review.cjs` (`H-04`), discrepancia de título sobre duplicados en `commercial-environment.test.ts:699` (`H-05`), incompatibilidad de `/` en `apps/api/src/market/connection.ts` (`H-06`) y concentración de llaves/túnel en `C:\` sin copia cifrada externa (`H-07`).
4. **Cobertura independiente ejecutada (testing):** se añadieron `6` pruebas negativas no redundantes en `apps/api/test/oauth-granular-audit-3c.test.ts`; en `lumaaudit155` Linux pasaron **`6/6` archivos afectados y `213/213` pruebas** (`19.34 s`, incluyendo `48/48` en `commercial-environment.test.ts` y `6/6` independientes), sonda SQL de `scope-review.cjs` en PostgreSQL 18 (`ROLLBACK`), más `typecheck` (`0`) y `lint` (`0`) en host. Las restantes `612` pruebas en `39` archivos, `79` escenarios, `60` visuales y `13` POSIX se conservan heredados al no existir cambios de código funcional.
5. **Bloqueo ML Developers:** no existe consulta enviada ni ticket abierto porque el formulario de Soporte exigió certificación del *Developer Partner Program*. Permanece vigente **`NO-GO COMERCIAL`**.

## Índice de entregables

- [Revisión del commit de Codex (`49421b6`)](revision-commit-codex.md)
- [Revisión de la matriz preliminar de permisos](revision-matriz-permisos.md)
- [Auditoría de las ocho pruebas nuevas](auditoria-ocho-pruebas.md)
- [Contrato efectivo de la política vigente](contrato-politica-vigente.md)
- [Separación entre permisos y capacidades](separacion-capacidades.md)
- [Auditoría del diagnóstico cifrado](auditoria-diagnostico.md)
- [Retención y recuperación diagnóstica](retencion-y-recuperacion.md)
- [Hallazgos de seguridad y calidad](hallazgos-seguridad.md)
- [Pruebas negativas independientes](pruebas-independientes.md)
- [Resultados de regresión y estrategia](resultados-regresion.md)
- [Evaluación arquitectónica (Alternativas A/B/C/D)](evaluacion-arquitectonica.md)
- [Estado comercial protegido y respaldos](estado-comercial-protegido.md)
- [Actividades paralelas posibles](actividades-paralelas.md)
- [Decisión formal de auditoría y NO-GO comercial](decision-auditoria.md)
- [Handoff a siguiente actividad](handoff-siguiente-actividad.md)
- [Pendientes](pendientes.md)
