# Entrega Frontend · UI/UX v17 (`v17-aprobacion-preparacion`)

## 1. Comprobación previa obligatoria de UI v16 (defecto de sincronía ordinal y conflicto 409)

Antes de implementar UI v17 se auditó y reprodujo sobre el backend real de `lumaaudit132` (`f12`) la inconsistencia reportada en las capturas `01-editor-suficiencia-86003-1920x1080.png` y `02-editor-grupos-86017-1920x1080.png` de UI v16:

1. **Diagnóstico comprobado:**
   - Las respuestas directas del servidor (`pieceRead` y `assessmentUnits`) eran íntegras y consistentes: en `86003`, la pieza `1` devolvía `{ phrase: "Serie de ensayo", name: "Árbol 0" }` (`reasons: []`) mientras la pieza `16` devolvía `{ phrase: "Serie de ensayo" }` con `origin: { phrase: "common" }` y `reasons: ["MISSING_NAME"]`; en `86017`, la pieza `1` pertenecía al grupo `1–10` (`"Serie de ensayo"`) y la pieza `12` al grupo `11–20` (`"Grupo dos"`).
   - Al inyectar demora en `pieceRead` desde Chromium real (`1 -> 16` en `86003` y `1 -> 12` en `86017`), el defecto procedía exclusivamente del frontend en [`ContractPieceEditorClient.tsx`](../../../../apps/web/components/ContractPieceEditorClient.tsx):
     1. El encabezado (`Pieza {selectedOrdinal} · composición efectiva`) se actualizaba de inmediato mientras `pieceReadResult` conservaba en memoria los campos de la pieza anterior (`1`) hasta que respondía el nuevo `pieceRead`.
     2. Los botones ordinales utilizaban `transition-all` (`150 ms`), por lo que en capturas tomadas justo al cambiar el estado la sombra activa (`ring-2`) seguía visible en `01` mientras crecía en `16`/`12`.
     3. Al responder HTTP `409` en [`PlanEditDialog`](../../../../apps/web/components/PieceEditorDialogs.tsx), la casilla `confirmedImpact` podía permanecer marcada, no se mostraba una comparación lado a lado entre la revisión vigente del servidor y el borrador local, y `onConflictReload` mostraba el aviso antes de terminar la recarga completa de `postPieceRead`.
2. **Corrección acotada y regresión:**
   - Se incorporó `PieceReadCacheEntry`, `doesPieceReadMatchSelection(entry, { sale, line, version, ordinal })` y `summarizePiecePlanComparison` en [`piece-editor-contract.ts`](../../../../apps/web/lib/piece-editor-contract.ts). Nótese que en `PieceInfo` del backend `data.sale` es el UUID interno de `SalesOrder.id`, por lo que la validación compara `entry.sale === selection.sale` (identificador externo), `entry.data.line === selection.line`, `version` cuando es explícita y `effective.piece === selection.ordinal`.
   - Se reemplazó el caché plano por tuplas validadas (`pieceReadEntry`, `latestOkReadEntry`, `unitsEntry`), limpiando la composición mostrada en cuanto cambia de ordinal (`"Consultando composición de la pieza {selectedOrdinal} en custodia…"`), quitando `transition-all` en ordinales con `aria-pressed` / `aria-current`, sincronizando `unitPage` desde `Ver efectiva` / `Ver pieza pendiente`, añadiendo el comparativo `[data-testid="plan-conflict-comparison"]` + reinicio de `confirmedImpact` en `409`, ordenando `refreshLineAfterMutation` antes de activar `hasServerConflict`, retirando estado no usado (`lineLoading`) y corrigiendo dos pares de comillas invertidas literales heredadas de UI v16.

## 2. Cambios implementados en UI v17 (`?vista=aprobacion`)

Se implementó la vista secundaria **Aprobación y preparación** en `/personalizaciones/[sale]?vista=aprobacion` respetando estrictamente los contratos BFF `POST /api/admin/catalog`, las guardas server-side y el retorno validado `desdeBandeja`:

- **Enrutamiento seguro, navegación secundaria e integración con UI v15:**
  - [`page.tsx`](../../../../apps/web/app/personalizaciones/[sale]/page.tsx) parsea `vista` (`parsePersonalizationDetailView`), montando [`ContractWorkApprovalClient.tsx`](../../../../apps/web/components/ContractWorkApprovalClient.tsx) para `?vista=aprobacion` y manteniendo UI v16 (`Instrucciones`) para `instrucciones` o cualquier otro valor (incluyendo `?vista=produccion` que aún corresponde a UI v18), reutilizando `requireAdmin`, `isLabAuthorizedEnv`, `isContractSalesAuthorizedServer` y `parseSafePersonalizationsReturnHref`.
  - [`ContractPersonalizationsBoard.tsx`](../../../../apps/web/components/ContractPersonalizationsBoard.tsx) agrega en el panel lateral el acceso **Aprobación y preparación** (`buildBoardApprovalHref`) conservando filtros, orden, página y tamaño de UI v15. No se modificó `AppShell.tsx` ni `volver` de `v08`.
- **Contratos locales, decodificadores estrictos e idempotencia ([`work-approval-contract.ts`](../../../../apps/web/lib/work-approval-contract.ts) y [`catalog-contract.ts`](../../../../apps/web/lib/catalog-contract.ts)):**
  - Decodificadores estrictos con validación de bandera sintética (`synthetic: true` en `WorkMeta`, `source: 'contract'`, `commercial: false`, `automationAllowed: false`) y verificación de coincidencia de `sale` para `workStatus`, `workMessages`, `workHistory`, `workUnits`, `workReleases`, `workApply` (`WorkAction`), `assessmentPreview`, `assessmentCurrent`, `assessmentHistory` y `assessmentSave`.
  - Compactación y validación de rangos para `PREPARE` (`buildWorkPrepareRangesFromOrdinals`, `parseWorkManualRangesText`, `validateStrictSortedDisjointRanges`): exclusivamente enteros positivos estrictamente crecientes y disjuntos dentro de una única línea liberada (`<= 200` intervalos), conteo exacto y límite previo de `<= 4096` bytes UTF-8 (`checkCommandByteSize`, rechazando `413` sin dividir ni truncar).
  - Constructores explícitos de intención sin automatización implícita para las siete operaciones de UI v17: `assessmentSave` (`expected: preview.fingerprint`), `REVIEW` (`UNCHANGED | INCORPORATED | PARTIAL | CORRECTION | AMBIGUOUS | INTERVENTION` en la lista cerrada `WORK_REVIEW_RESOLUTIONS`), `APPROVE` (`human: true`, `reason: 'CHECKED'` y `restart: true` obligatorio cuando existe liberación previa), `REJECT` y `CORRECT` (motivos cerrados en `WORK_PROBLEM_REASONS` + `1..8` `PieceFields` + alcance opcional `{ line, ranges, count }`), `RELEASE` (`reason: 'CHECKED'`, sin `human`), `SUSPEND` (suspensión completa de liberación) y `PREPARE` (`PENDING -> PREPARED`).
- **Interfaz operativa y diálogos transaccionales ([`ContractWorkApprovalClient.tsx`](../../../../apps/web/components/ContractWorkApprovalClient.tsx) y [`WorkApprovalDialogs.tsx`](../../../../apps/web/components/WorkApprovalDialogs.tsx)):**
  - **Lectura inicial de solo consulta:** carga `workStatus`, `assessmentPreview`, `assessmentCurrent`, `assessmentHistory` (paginado), `workMessages`, `workHistory` (filtrable por `WorkAction`) y `workReleases`, además de `workUnits` paginado (`20` / `50`) sobre la línea liberada activa seleccionada. Nunca ejecuta `evaluate`, `assessmentSave`, `workApply`, `replyContent` ni `replyFiles` automáticamente.
  - **Revisión administrativa de mensajes:** consulta texto y metadatos bajo clic explícito (`Consultar contenido`, `Consultar referencias` sin descargar binarios ni renderizar SVG) y habilita `Registrar revisión` diferenciando resoluciones que mantienen bloqueo (`PARTIAL`, `AMBIGUOUS`, `CORRECTION`, `INTERVENTION`) frente a `INCORPORATED` / `UNCHANGED`.
  - **Separación estricta de pasos y reinicio integral:** guardar evaluación, aprobar (`human: true`), liberar (`RELEASE`), rechazar/corregir, suspender y preparar requieren modal y casilla de confirmación propios; ante liberación previa activa, `APPROVE` muestra aviso destacado de reinicio integral (`restart=true`) con doble casilla obligatoria.
  - **Recuperación `503` y reconciliación `409` sin reintento automático (`WorkRecoveryAlertBanner`):** conserva en memoria el `WorkApplyCommand` y su `request` UUID (nunca `localStorage`/`sessionStorage`), bloquea acciones incompatibles (`Rechazar`, `Solicitar corrección`, `Aprobar`, `Liberar`, `Suspender`, `Preparar`), expone `Consultar estado e historial en servidor` y habilita `Reenviar exactamente el mismo intento (mismo UUID)` únicamente tras confirmación explícita. Ante `409` muestra lado a lado el intento local y el estado vigente del servidor sin actualizar `expected` ni `fingerprint` silenciosamente. Ante `401`/`403` limpia de inmediato todo estado protegido en memoria.

## 3. Archivos modificados

### Código productivo y pruebas en `apps/web/`
- [catalog-contract.ts](../../../../apps/web/lib/catalog-contract.ts) (modificado: categorías `'assessmentSave' | 'workRead' | 'workWrite'` y mensajes específicos de `409` / `413` / `503`)
- [personalization-board-contract.ts](../../../../apps/web/lib/personalization-board-contract.ts) y [personalization-board-contract.test.ts](../../../../apps/web/lib/personalization-board-contract.test.ts) (modificados: `PersonalizationDetailView`, `parsePersonalizationDetailView`, `buildBoardApprovalHref` y pruebas de navegación entre vistas)
- [piece-editor-contract.ts](../../../../apps/web/lib/piece-editor-contract.ts) y [piece-editor-contract.test.ts](../../../../apps/web/lib/piece-editor-contract.test.ts) (modificados: guardas de caché `PieceReadCacheEntry` / `doesPieceReadMatchSelection`, `summarizePiecePlanComparison` y prueba de regresión UI v16 -> `8` pruebas en archivo)
- [ContractPieceEditorClient.tsx](../../../../apps/web/components/ContractPieceEditorClient.tsx) y [PieceEditorDialogs.tsx](../../../../apps/web/components/PieceEditorDialogs.tsx) (modificados: corrección integral de sincronía ordinal v16, eliminación de transición en botones ordinales, comparativo `409` + reinicio de casilla, helper `refreshLineAfterMutation` y limpieza de advertencias)
- [work-approval-contract.ts](../../../../apps/web/lib/work-approval-contract.ts) (nuevo: contratos BFF UI v17, compactador/validador de rangos, cálculo UTF-8 `413`, constructores `assessmentSave` / `workApply` y elegibilidad)
- [work-approval-contract.test.ts](../../../../apps/web/lib/work-approval-contract.test.ts) (nuevo: `6` pruebas unitarias sobre rangos disjuntos/traslapados/`>200`/`413` por rangos y multibyte, `restart=true`, `RELEASE` sin `human`, motivos cerrados, `synthetic: true` y elegibilidad en `SUSPENDED`)
- [WorkApprovalDialogs.tsx](../../../../apps/web/components/WorkApprovalDialogs.tsx) (nuevo: `AssessmentSaveConfirmDialog`, `WorkActionConfirmDialog` y `WorkRecoveryAlertBanner`)
- [ContractWorkApprovalClient.tsx](../../../../apps/web/components/ContractWorkApprovalClient.tsx) (nuevo: vista completa `/personalizaciones/[sale]?vista=aprobacion`)
- [page.tsx](../../../../apps/web/app/personalizaciones/[sale]/page.tsx) (modificado: selección por `?vista=aprobacion` manteniendo fallback seguro a `Instrucciones`)
- [ContractPersonalizationsBoard.tsx](../../../../apps/web/components/ContractPersonalizationsBoard.tsx) (modificado: enlace **Aprobación y preparación** en el drawer lateral de UI v15)

### Documentación de entrega en `docs/ui-reference/`
- [README.md](../../README.md) (actualizado con fila `v17-aprobacion-preparacion`)
- [resumen.md](./resumen.md) (este documento)
- Capturas en `./capturas/`:
  - `01-v16-regresion-86003-pieza16-1920x1080.png`
  - `02-v16-regresion-86017-pieza12-1920x1080.png`
  - `03-v17-escritorio-86008-1920x1080.png`
  - `04-v17-portatil-1366x768.png`
  - `05-v17-tableta-820x1024.png`
  - `06-v17-movil-390x844.png`
  - `07-v17-movil-320x640.png`
  - `08-v17-oscuro-86008-1920x1080.png`
  - `09-v17-evaluacion-guardada-86006-1920x1080.png`
  - `10-v17-preparacion-lote-86008-1920x1080.png`
  - `11-v17-revision-mensajes-86019-1920x1080.png`
  - `12-v17-reinicio-integral-86011-1920x1080.png`
  - `13-v17-conflicto-409-86008-1920x1080.png`
  - `14-v17-recuperacion-503-1920x1080.png`

## 4. Validaciones ejecutadas y resultados

Todas las validaciones posteriores al último cambio en `apps/web/` se ejecutaron en el entorno aislado `lumaaudit132` (`scripts/audit-f12.ps1 -SubnetId 132 -Development`):

| Validación | Alcance | Resultado |
| --- | --- | --- |
| `audit-f12.ps1 build` + `services` | Prisma generate, build completo workspace (`packages/*` y `apps/web` Next.js 16.4.6 Turbopack) y recreación de imágenes `lumaaudit132` | Aprobado (código 0) |
| `audit-f12.ps1 test` | `pnpm -r typecheck` (`7/7` proyectos), `eslint apps packages tests` (`0` errores) y `vitest run` (`38` archivos, `717` pruebas, incluyendo `6` en `work-approval-contract.test.ts`, `8` en `piece-editor-contract.test.ts` y `10` en `personalization-board-contract.test.ts`) | Aprobado (`38/38` archivos, `717/717` pruebas) |
| `audit-f12.ps1 scenarios` | Escenarios históricos del simulador | Aprobado (`79/79`) |
| `audit-f12.ps1 bff` + `visual` | Sonda BFF (`BFF 200 400 404 403 401 OK`) y regresión visual (`1366x768` y `390x844`, claro y oscuro) | Aprobado (`results 60 0 52 0`) |
| E2E Chromium — regresión v16 y lectura pura v17 (`f12`) | Demora inyectada `700 ms` en `pieceRead` (`86003` pieza `1->16` y `86017` pieza `1->12` con `0` fuga de pieza `1`), navegación `v15 <-> v16 <-> v17` preservando `asc` + `50`, bloqueo open-redirect y `?vista=produccion -> Instrucciones`, órdenes `86003/86004/86005/86006/86013/86019/86008` sin contenido oculto precargado ni ops de escritura automáticos, y matriz `1920x1080`, `1366x768`, `820x1024`, `390x844` (`5` ranuras móviles exactas) y `320x640` + oscuro | Aprobado (`{"ok":true,"mode":"read","opsCount":108,"opsAfterV17Open":36}`, `0` errores de página, `0` desbordamiento horizontal) |
| Auditoría SQL y WireMock posterior a lectura | Comparación por tabla (`count` y `md5`) y conteo WireMock | Aprobado (`wiremock_before=1666 -> wiremock_after_read=1666`; solo cambiaron `AdminSession` `385->386`, `PieceAudit` `6896->6914` y hash de `User` `298->298`; `0` cambios en `PieceRevision`, `PieceAssessment`, `CatalogEvaluation`, `WorkEvent`, `DecisionRecord`, `SendIntent`, `SendKey`, `SendAudit`, `ReplySource`, `SalesOrder`) |
| E2E Chromium — escritura, concurrencia, idempotencia y barrera `401` (`f12`) | `86001` conflicto real `409` v16 (`v2` vs borrador local + desmarcado de casilla) y `assessmentSave` (`Pendiente de guardar -> Persistida vigente`); `86006` `APPROVE -> RELEASE`; `86008` `PREPARE` `[[1,5],[9,10]]` (`7/20`) + bloqueo local `1-5, 4-8` (`superpone`); `86019` `Consultar contenido` + `REVIEW(PARTIAL)` -> enlace en v16 -> `REVIEW(INCORPORATED)`; `86007` `CORRECT`; `86003` `REJECT`; `86011` `APPROVE(restart=true)` -> `RELEASE` (`0/20`, `Disponible`); `86008` `SUSPEND` + `replay=true` + rechazo `409` UUID incompatible + conflicto UI `409` (`work-recovery-409`) + descarte; y `401` al limpiar cookies | Aprobado (`{"ok":true,"mode":"write","opsCount":226}`, `0` errores de página) |
| Auditoría SQL y WireMock posterior a escritura | Comparación por tabla (`count` y `md5`) y WireMock tras mutaciones | Aprobado (`wiremock_after_write=1666`; solo cambiaron `AdminSession` `386->387`, `CatalogEvaluation` `5836->5840`, `PieceAssessment` `2595->2596`, `PieceAudit` `6914->6936`, `PieceRevision` `5030->5033`, `PieceSource` `23->24`, `ReplyAudit` `8320->8322`, `User` hash `298->298`, `WorkEvent` `6628->6638`; `0` mutaciones en `SendIntent`, `SendKey`, `SendAudit`, `SalesOrder`, `OAuth`) |
| Prueba real HTTP `503` y recuperación idempotente exacta | Detención real de `lumaaudit132-api-1` al confirmar `APPROVE` en `86006`, verificación de banner `work-recovery-503` con UUID `6449f673-aef5-49af-90a2-ee4b13f1c6d7` preservado y bloqueo de botones incompatibles, reinicio a `healthy`, `Consultar estado e historial en servidor`, reconfirmación y reenvío con UUID y cuerpo JSON idénticos | Aprobado (`V17_503_EXACT_IDEMPOTENT_RECOVERY_OK`) |
| Restauración final `f12` + `probe` + `stop` | `seed` (`Testing snapshot ready normal`), `f12` (`Testing snapshot ready f12`), `probe` (`F126 BFF OK`) y `stop` ordenado de `lumaaudit132-*` conservando `lumaui102-*`, `lumaes-manager-*`, `guacamole`, `guacamole-db`, `guacd`, `cloudflared` | Aprobado |

## 5. Capturas de evidencia

### Regresión UI v16 bajo respuestas demoradas (`86003` pieza `16` y `86017` pieza `12`)
![Regresión ordinal v16 en 86003 pieza 16 sin fuga de pieza 1](./capturas/01-v16-regresion-86003-pieza16-1920x1080.png)
![Regresión ordinal v16 en 86017 pieza 12 grupo 11-20](./capturas/02-v16-regresion-86017-pieza12-1920x1080.png)

### Matriz responsiva y tema oscuro (`86008`: `1920x1080`, `1366x768`, `820x1024`, `390x844`, `320x640`)
![Vista Aprobación y preparación en 1920x1080](./capturas/03-v17-escritorio-86008-1920x1080.png)
![Vista Aprobación y preparación en portátil 1366x768](./capturas/04-v17-portatil-1366x768.png)
![Vista Aprobación y preparación en tableta 820x1024](./capturas/05-v17-tableta-820x1024.png)
![Vista Aprobación y preparación en móvil 390x844 con navegación de 5 ranuras](./capturas/06-v17-movil-390x844.png)
![Vista Aprobación y preparación en móvil estrecho 320x640 sin desbordamiento](./capturas/07-v17-movil-320x640.png)
![Vista Aprobación y preparación en tema oscuro 1920x1080](./capturas/08-v17-oscuro-86008-1920x1080.png)

### Flujos transaccionales, revisión, reinicio integral, `409` y recuperación `503`
![Evaluación SUFFICIENT vigente con aprobación independiente habilitada en 86006](./capturas/09-v17-evaluacion-guardada-86006-1920x1080.png)
![Selección por rangos disjuntos 1-5 y 9-10 para PREPARE en 86008](./capturas/10-v17-preparacion-lote-86008-1920x1080.png)
![Revisión de mensaje INCORPORATED tras enlace en v16 sobre 86019](./capturas/11-v17-revision-mensajes-86019-1920x1080.png)
![Confirmación de reinicio integral obligatorio restart=true sobre 86011](./capturas/12-v17-reinicio-integral-86011-1920x1080.png)
![Panel de reconciliación tras conflicto HTTP 409 en 86008](./capturas/13-v17-conflicto-409-86008-1920x1080.png)
![Recuperación ante caída real HTTP 503 preservando UUID idempotente en 86006](./capturas/14-v17-recuperacion-503-1920x1080.png)

## 6. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. **Contratos reales del servidor:** se omitieron identificadores sintéticos, cálculos demostrativos en memoria, selector de escenarios y transiciones simuladas presentes en `referencia.html`.
2. **Confirmación reforzada y separación de operaciones:** la acción **Guardar evaluación** se mantiene separada de **Aprobar instrucciones**, **Liberar trabajo** es independiente de la aprobación, y las acciones `APPROVE` con liberación previa (`restart=true`), `REJECT`, `CORRECT`, `SUSPEND` y `PREPARE` exigen diálogos dedicados con resumen de impacto y casillas explícitas.
3. **Recuperación ante `503` y `409` sin mutación silenciosa:** las alertas de recuperación presentan en memoria el comando exacto, el `request` UUID y la lectura fresca del servidor sin refrescar `expected` ni `fingerprint` automáticamente.
4. **Historial paginado de evaluaciones persistidas:** `Evaluación de suficiencia` incluye acordeón paginado para `assessmentHistory`, evitando sobrecargar la columna central cuando hay múltiples evaluaciones previas.

## 7. Problemas detectados y resueltos durante la iteración

- **Defecto real en UI v16 (`PieceInfo.sale` vs clave externa):** al implementar `doesPieceReadMatchSelection`, se comprobó que `PieceInfo.sale` en PostgreSQL y `pieceRead` devuelve el UUID interno `SalesOrder.id` y no el código externo (`"86003"`), y que `refreshLineAfterMutation` debía ejecutarse antes de activar `hasServerConflict` para evitar mostrar momentáneamente la versión previa en el comparativo `409`.
- **Sincronía al descartar alertas o cerrar modales:** tanto al confirmar una acción como al descartar `work-recovery-409`, `loadApprovalWorkspace` recarga el estado del servidor en segundo plano (`Consultando…`); mantener el botón deshabilitado mientras recarga evita acciones sobre versiones obsoletas.

## 8. Limitaciones

- La ruta `/personalizaciones/[sale]?vista=aprobacion` opera únicamente en el perfil privado de testing (`APP_ENV=testing`, `ML_MODE=disabled`, `FRONTEND_TEST=private`, `host=web:3000`); en producción devuelve `404`.
- Cualquier cuerpo JSON de `workApply` que supere `4096` bytes UTF-8 (por ejemplo lotes cercanos a 200 rangos con cifras largas o combinaciones de rangos y campos en `REJECT`/`CORRECT`) es bloqueado localmente antes de enviarse (`HTTP 413`) sin dividirse ni truncarse.
- El historial de intento incierto (`HTTP 503`) reside exclusivamente en memoria de la pestaña activa conforme al requisito de seguridad; si el operador recarga o cierra la pestaña pierde la referencia en memoria y deberá consultar el estado/historial vigente antes de decidir si reintenta.
- No se implementaron acciones de piso/producción ni verificación de calidad (`START`, `ENGRAVE`, `VERIFY`, `FAIL`, `INCIDENT`, `REPLACE`, `FINISH`), envío de mensajes ni descarga de binarios; la pestaña `Producción` permanece reservada para UI v18.

## 9. Recomendaciones para futuras iteraciones

- **UI v18 (Producción y verificación de calidad):** incorporar `?vista=produccion` dentro de `/personalizaciones/[sale]` sobre los mismos patrones de retorno `desdeBandeja`, recuperación idempotente de `workApply`, consulta por rango de `workUnits` y aislamiento respecto a `v08`.
- **Reconciliación visual en `work-recovery-409`:** considerar esperar a que termine `loadApprovalWorkspace()` antes de mostrar los datos del servidor en el panel `409` (como se hizo con `refreshLineAfterMutation` en `PlanEditDialog`), de modo que el estado lateral del servidor siempre nazca actualizado al primer render de la alerta.

## 10. Pendientes de backend

- No se realizaron cambios en backend, BFF, `@lumaes/contracts`, Prisma (`18` migraciones intactas), Redis, Worker ni infraestructura; se conservaron intactos todos los cambios locales previos de `F12.6`, `UI v15` y `UI v16`.
- El contrato `POST /api/admin/catalog` mantiene el tope estricto de `4096` bytes UTF-8 por petición, lo que limita el tamaño máximo de arreglos `ranges` largos en una sola llamada de `PREPARE`.
