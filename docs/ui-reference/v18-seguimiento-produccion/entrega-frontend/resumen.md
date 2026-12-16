# Entrega Frontend · UI/UX v18 (`v18-seguimiento-produccion`)

## 1. Corrección previa obligatoria de UI v17 (`work-recovery-409`)

Conforme a la recomendación de UI v17 y al apartado 3 de [`spec.md`](../entrada/spec.md), se corrigió la secuencia de reconciliación tras `HTTP 409` sin mutar ni descartar la propuesta original del operador:

- **Contrato local de estado ([`work-approval-contract.ts`](../../../../apps/web/lib/work-approval-contract.ts)):** se añadieron `serverRefreshState?: 'idle' | 'loading' | 'fresh' | 'error'` y `serverRefreshError?: string | null` a `PendingWorkOperation`.
- **Panel compartido de recuperación ([`WorkApprovalDialogs.tsx`](../../../../apps/web/components/WorkApprovalDialogs.tsx)):** `WorkRecoveryAlertBanner` congela `command` (`expected`, `fingerprint`, `request` UUID, `reason` y `ranges`) y presenta estado **«Consultando estado vigente en servidor…»** (`[data-testid="work-recovery-loading"]`) hasta recibir respuesta fresca y validada (`[data-testid="work-recovery-fresh"]`). Mientras la recarga está en curso o falla (`[data-testid="work-recovery-reload-error"]`), oculta lecturas anteriores de `workStatus` para no mostrarlas como vigentes y deshabilita **«Descartar propuesta obsoleta y reevaluar»**.
- **Flujo en v17 y reutilización en v18 ([`ContractWorkApprovalClient.tsx`](../../../../apps/web/components/ContractWorkApprovalClient.tsx) y [`ContractWorkProductionClient.tsx`](../../../../apps/web/components/ContractWorkProductionClient.tsx)):** `loadApprovalWorkspace({ preservePendingOnError: true })` y `loadProductionWorkspace({ preservePendingOnError: true })` conservan `pendingOp` cuando la recarga falla (`503`), y ante `401`/`403` ejecutan `handleSecurityError` limpiando de inmediato el estado protegido en memoria.
- **No regresión de UI v16:** se mantuvo y verificó nuevamente la coordinación ordinal/línea/versión en `pieceRead` con respuestas demoradas (`86003` pieza `1 → 16` sin nombre y `86017` pieza `1 → 12` «Grupo dos»).

## 2. Cambios implementados en UI v18 (`?vista=produccion`)

Se implementó la vista secundaria **Seguimiento de producción** en `/personalizaciones/[sale]?vista=produccion`, última iteración visual del bloque `F12.6 / UI v15–v18`:

- **Enrutamiento y retorno validado:**
  - [`personalization-board-contract.ts`](../../../../apps/web/lib/personalization-board-contract.ts) agrega `'produccion'` a `PersonalizationDetailView`, actualiza `parsePersonalizationDetailView` (conservando fallback desconocido a `instrucciones`) y añade `buildBoardProductionHref`.
  - [`page.tsx`](../../../../apps/web/app/personalizaciones/[sale]/page.tsx) renderiza [`ContractWorkProductionClient.tsx`](../../../../apps/web/components/ContractWorkProductionClient.tsx) para `?vista=produccion`, manteniendo las guardas SSR (`requireAdmin`, `isLabAuthorizedEnv`, `isContractSalesAuthorizedServer`, `parseSafePersonalizationsReturnHref`).
  - [`ContractPersonalizationsBoard.tsx`](../../../../apps/web/components/ContractPersonalizationsBoard.tsx), [`ContractPieceEditorClient.tsx`](../../../../apps/web/components/ContractPieceEditorClient.tsx) y [`ContractWorkApprovalClient.tsx`](../../../../apps/web/components/ContractWorkApprovalClient.tsx) enlazan la pestaña **Producción** preservando `desdeBandeja`. `AppShell.tsx` y `volver` (`v08`) permanecieron intactos.
- **Contratos efectivos y dominio de producción ([`work-production-contract.ts`](../../../../apps/web/lib/work-production-contract.ts)):**
  - **Lecturas estrictas (solo consulta):** `workStatus`, `workUnits`, `workReleases`, `workHistory` (paginado `page/size` y filtro por `WorkAction`, etiquetado como historial completo de la venta) y `releaseUnits` (`readOnly: true`, pareja obligatoria `from/to` o ambos vacíos, comprobación de coincidencia `sale`, `release`, `line`, `synthetic: true` y cadena decimal `sale`).
  - **Inspección bajo clic explícito de revisión y grupos:** `fetchAuthorizedLineInstructionsRevision` recorre páginas de `pieceHistory` por `before` exclusivo y ejecuta `pieceRead` únicamente al pulsar **Consultar grupos y revisión autorizada (`pieceHistory`)** o **Ver instrucción en revisión autorizada**, anclado al UUID exacto `lines[i].instructions`. No se autoejecutan `evaluate`, `assessmentSave`, `pieceSave`, `APPROVE`, `RELEASE`, `REVIEW`, ni envíos de mensajes.
  - **Separación de series históricas vs serie vigente:** `classifyReleaseHistoryBadge` distingue `latest`/`current`/`SUSPENDED`/`COMPLETED` frente a liberaciones históricas sustituidas (`SUPERSEDED`, aclarando que no equivale a suspensión explícita) y bloquea toda selección/mutación física en modo histórico.
  - **Transiciones físicas, calidad, incidencias, cierre y suspensión:** constructores tipados para `START` (`PREPARED → IN_PROGRESS`), `ENGRAVE` (`IN_PROGRESS → ENGRAVED`), `VERIFY` (`ENGRAVED → QUALITY_APPROVED`), `FAIL` (`ENGRAVED → INCIDENT` con motivo cerrado), `INCIDENT` (`PENDING/PREPARED/IN_PROGRESS/ENGRAVED → INCIDENT` con motivo cerrado), `REPLACE` (`INCIDENT → PENDING` intento `+1` con enlace directo a `?vista=aprobacion` para `PREPARE`), `FINISH` (sin `line`/`ranges`/`count`/`human`, bloqueado hasta que `100%` de elegibles esté en `QUALITY_APPROVED` sin obstáculos) y `SUSPEND` (suspensión completa conservando el estado físico previo). Incluye validador de `1..200` intervalos ordenados disjuntos y tope estricto previo de `4096` bytes UTF-8 (`HTTP 413`).
- **Interfaz operativa y control de concurrencia ([`ContractWorkProductionClient.tsx`](../../../../apps/web/components/ContractWorkProductionClient.tsx) y [`WorkProductionDialogs.tsx`](../../../../apps/web/components/WorkProductionDialogs.tsx)):**
  - **5 KPIs globales** sobre `workStatus` completo (no la página visible): Autorización y etapa (`stage`, `approval`, `canWork`), Unidades liberadas, Calidad aprobada global (`ENGRAVED` sin verificar), Incidencias (`INCIDENT` activas vs histórico acumulado) e Intentos físicos (`attempts` y `additionalAttempts`).
  - **Selector de unidades y lotes:** filtro explícito etiquetado como **solo de página visible** (`[data-testid="page-filter-scope-note"]`), botones rápidos por estado visible, rango manual o casillas individuales, e inspección por pieza sin mutar la selección de lote.
  - **Sincronía post-mutación sin carrera de versión:** `executeWorkApplyCommand` limpia `lastReceipt` previo al iniciar una nueva mutación y mantiene `workBusy=true` (y botones de transición deshabilitados) hasta concluir la recarga fresca de `loadProductionWorkspace()`, evitando abrir un segundo diálogo con `version`/`fingerprint` anteriores.
  - **Recuperación `503`/`409` y barreras `401`/`403`:** reutiliza `WorkDialogShell` y `WorkRecoveryAlertBanner` conservando comando exacto y UUID solo en memoria; ante `401`/`403` limpia todo estado en memoria sin guardar en `localStorage`/`sessionStorage`/`IndexedDB`.

## 3. Archivos modificados

### Código productivo y pruebas en `apps/web/`
- [`work-production-contract.ts`](../../../../apps/web/lib/work-production-contract.ts) (nuevo: contratos de lectura/escritura UI v18, `releaseUnits`, localizador `pieceHistory`/`pieceRead`, evaluación de elegibilidad/bloqueadores `FINISH`, `413` UTF-8 y clasificadores de series)
- [`work-production-contract.test.ts`](../../../../apps/web/lib/work-production-contract.test.ts) (nuevo: `5` pruebas unitarias de transiciones, `413` > 4096 B, bloqueo `FINISH` con `ENGRAVED`, `releaseUnits` `{from,to}` / `readOnly=true`, `pieceHistory`+`pieceRead` por `lines[].instructions`, selecciones mixtas y filtro de página)
- [`WorkProductionDialogs.tsx`](../../../../apps/web/components/WorkProductionDialogs.tsx) (nuevo: `ProductionActionConfirmDialog` con motivos cerrados `WORK_PROBLEM_REASONS`, advertencia de selección mixta y tamaño UTF-8)
- [`ContractWorkProductionClient.tsx`](../../../../apps/web/components/ContractWorkProductionClient.tsx) (nuevo: vista completa `/personalizaciones/[sale]?vista=produccion` responsiva y accesible en claro/oscuro)
- [`personalization-board-contract.ts`](../../../../apps/web/lib/personalization-board-contract.ts) y [`personalization-board-contract.test.ts`](../../../../apps/web/lib/personalization-board-contract.test.ts) (modificados: soporte `?vista=produccion`, `buildBoardProductionHref` y prueba de enrutamiento)
- [`work-approval-contract.ts`](../../../../apps/web/lib/work-approval-contract.ts), [`WorkApprovalDialogs.tsx`](../../../../apps/web/components/WorkApprovalDialogs.tsx) y [`ContractWorkApprovalClient.tsx`](../../../../apps/web/components/ContractWorkApprovalClient.tsx) (modificados: corrección `work-recovery-409`, `WorkDialogShell` exportado y enlace a `Producción`)
- [`ContractPieceEditorClient.tsx`](../../../../apps/web/components/ContractPieceEditorClient.tsx) y [`ContractPersonalizationsBoard.tsx`](../../../../apps/web/components/ContractPersonalizationsBoard.tsx) (modificados: pestaña/enlace **Producción** conservando `desdeBandeja`)
- [`page.tsx`](../../../../apps/web/app/personalizaciones/[sale]/page.tsx) (modificado: montaje de `ContractWorkProductionClient` para `activeView === 'produccion'`)

### Documentación y evidencias en `docs/ui-reference/`
- [`README.md`](../../README.md) (índice actualizado con `v18-seguimiento-produccion`)
- [`resumen.md`](./resumen.md) (este informe)
- `16` capturas en `./capturas/` (ver sección 5)

## 4. Validaciones ejecutadas y resultados

Todas las validaciones posteriores al último cambio en `apps/web/` se ejecutaron dentro de la composición aislada `lumaaudit132` (`scripts/audit-f12.ps1 -SubnetId 132 -Development` en navegador Chromium Linux interno sobre `http://web:3000`):

| Validación | Alcance | Resultado |
| --- | --- | --- |
| `audit-f12.ps1 build` + `services` | Prisma generate, build completo workspace (`packages/*` + `apps/web` Next.js 16.4.6 Turbopack) y recreación de imágenes `lumaaudit132` | Aprobado (código `0`, servicios `healthy`) |
| `audit-f12.ps1 test` | `pnpm -r typecheck` (`7/7` proyectos), `eslint apps packages tests` (`0` errores) y `vitest run` (`39` archivos, `722` pruebas, incluyendo `5` nuevas en `work-production-contract.test.ts`) | Aprobado (`39/39` archivos, `722/722` pruebas) |
| `audit-f12.ps1 scenarios` | Escenarios históricos del simulador | Aprobado (`79/79`) |
| `audit-f12.ps1 bff` + `visual` | Sonda BFF (`BFF 200 400 404 403 401 OK`) y regresión visual (`1366x768` y `390x844`, claro y oscuro) | Aprobado (`results 60 0 52 0`) |
| E2E Chromium — lectura pura + regresión v16 (`f12`) | `86015` (estados mixtos, `FINISH` bloqueado por `ENGRAVED`, filtro explícito de página), `86016` (2 series: vigente vs `SUPERSEDED` solo lectura, `pieceHistory`+`pieceRead` en `lines[].instructions`, tramo `releaseUnits {from:2,to:7}` = `6`), `86008` (enlace `PREPARE`), `86011` (`SUSPENDED`), `86012` (`COMPLETED`), `86013` (`CANCELLED`), demora `pieceRead` v16 (`86003` p16 y `86017` p12), navegación `v15<->v16<->v17<->v18` y matriz `1920x1080`, `1366x768`, `820x1024`, `390x844` (`5` ranuras móviles) y `320x640` + `Tema: oscuro` | Aprobado (`87` / `88` lecturas, `0` escrituras, `0` `pageerror`, `0` desbordamiento horizontal; única consola 404 `/favicon.ico`) |
| Auditoría SQL (`count` + `md5`) y WireMock post-lectura | Comparación integral de tablas públicas (`pre-readonly` vs `post-readonly`) y `GET /__admin/requests` en WireMock | Aprobado (`WireMock = 1249 -> 1249`; solo cambiaron `AdminSession` `512->513`, `PieceAudit` `8844->8860` por auditoría de lectura `pieceRead`, y `User` `379->379` por acceso; **`0`** cambios en `BuyerReply`, `ReplySource`, `ReplyAudit`, `CatalogEvaluation`, `PieceRevision`, `PieceRequirement`, `PieceAssessment`, `WorkEvent`, `DecisionRecord`, `SendIntent`, `SendKey`, `SendAudit`, `SalesOrder`) |
| E2E Chromium — v17 `409`, escrituras, concurrencia, `replay`, `403` y `401` (`f12`) | `86006` v17 `409` con demora + `503` en recarga (`Consultando...` -> error sin descartar -> reintento fresco -> descarte), `86014` `START` disjunto (`1-5, 9-10`) + mezcla `1,6` atómica sin mutar `#6` + bloqueo cliente `>200` intervalos + `SUSPEND` completo conservando físico previo, `86009` `ENGRAVE 1-10`, `86010` carrera real en 2 pestañas (`409` real servidor) + `REPLACE` + `replay=true` idempotente + `409` UUID incompatible + v17 `PREPARE`, `86015` flujo completo (`VERIFY 2-15` -> `FAIL 16` (`WRONG_TEXT`) -> `INCIDENT 17` (`DESIGN`) -> `REPLACE 16-17` -> v17 `PREPARE` -> `START` -> `ENGRAVE` -> `VERIFY` -> `FINISH` sin `line`/`ranges`/`count`/`human` -> `Finalizada 20/20`), barrera `403` por `Origin` inválido y barrera `401` tras logout limpiando memoria | Aprobado (`pageErrors: 0`) |
| Auditoría SQL (`count` + `md5`) y WireMock post-escritura | Comparación `post-readonly` vs `post-writes` y conteo WireMock | Aprobado (`WireMock = 1249 -> 1249`; solo cambiaron `WorkEvent` `8544->8558` (`+14`), `AdminSession` `513->514` y `User` `379->379`; **`0`** mutaciones en `BuyerReply`, `ReplySource`, `ReplyAudit`, `CatalogEvaluation`, `PieceRevision`, `PieceRequirement`, `PieceAssessment`, `PieceAudit`, `DecisionRecord`, `SendIntent`, `SendKey`, `SendAudit`, `SalesOrder`) |
| Caída real HTTP `503` y recuperación idempotente | `docker stop lumaaudit132-api-1` antes de confirmar `ENGRAVE 11-12` en `86009` (`UUID 85ffdf96-693e-4bdd-85af-534fcb27f7d0`), recarga offline (`503`), `docker start` + `healthy`, reconsulta fresca, marca explícita y reenvío con UUID/cuerpo idénticos -> `HTTP 200 v6` y `Grabadas` | Aprobado (`ok: true`, `pageErrors: 0`, `WireMock = 1249`) |
| Restauración final `f12`, `probe` y `stop` | `audit-f12.ps1 f12` (`Testing snapshot ready f12`), `audit-f12.ps1 probe` (`UTF8 500 6089 413`, `F126 BFF OK`) y `audit-f12.ps1 stop` | Aprobado (`lumaaudit132-*` detenidos conservando volúmenes `engraving`/`testpg`/`testredis`; `guacamole*`, `lumaes-manager-*`, `lumaui102-*` intactos) |

## 5. Capturas de evidencia

### Matriz responsiva, tema oscuro, filtro de página y liberación histórica (`f12`)
![Vista Producción 86015 en escritorio 1920x1080](./capturas/01-produccion-86015-escritorio-1920x1080.png)
![Filtro explícito de página visible en 86015 1920x1080](./capturas/02-produccion-filtro-pagina-86015-1920x1080.png)
![Vista Producción en portátil 1366x768](./capturas/03-portatil-1366x768.png)
![Vista Producción en tableta 820x1024](./capturas/04-tableta-820x1024.png)
![Vista Producción en móvil 390x844 con barra inferior de 5 ranuras](./capturas/05-movil-390x844.png)
![Consulta histórica readOnly en 86016 con dos liberaciones y tramo 2-7](./capturas/06-liberacion-historica-86016-1920x1080.png)
![Vista Producción en móvil estrecho 320x640 sin desbordamiento horizontal](./capturas/07-movil-estrecho-320x640.png)
![Vista Producción en tema oscuro real 1920x1080](./capturas/08-modo-oscuro-1920x1080.png)

### Corrección `409` v17, transiciones físicas, concurrencia, cierre y recuperación `503`
![Alerta work-recovery-409 en estado Consultando durante recarga demorada](./capturas/09-v17-409-consultando.png)
![Alerta work-recovery-409 tras fallo 503 de recarga preservando propuesta y UUID](./capturas/10-v17-409-error-recarga.png)
![Transición por lote disjunto START 1-5 y 9-10 en 86014](./capturas/11-transicion-start-lote-86014.png)
![Grabado parcial 1-10 en 86009 con FINISH bloqueado por piezas ENGRAVED](./capturas/12-engrave-sin-verificar-86009.png)
![Reposición REPLACE en 86010 con intento 2 y enlace directo a PREPARE en v17](./capturas/13-reposicion-replace-86010.png)
![Cierre completo FINISH en 86015 con 20/20 Verificadas e historial de 16 eventos](./capturas/14-finalizacion-finish-86015.png)
![Suspensión completa SUSPEND en 86014 conservando estado físico previo](./capturas/15-suspension-suspend-86014.png)
![Caída real HTTP 503 en 86009 preservando UUID idempotente en memoria](./capturas/16-indisponibilidad-503-y-uuid.png)

## 6. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. **Sin datos sintéticos ni lógica local de prototipo:** se omitieron el selector de escenarios de demostración, los cálculos demostrativos en memoria y los identificadores ficticios de `referencia.html`. Todas las transiciones, contadores y validaciones provienen de `POST /api/admin/catalog`.
2. **Separación de responsabilidades con UI v17 (`PREPARE`):** tal como dicta el contrato y `spec.md`, las reposiciones `PENDING` creadas por `REPLACE` no se preparan dentro de v18, sino que muestran un banner y enlace directo a `?vista=aprobacion` (v17) preservando contexto y `desdeBandeja`.
3. **Diálogos modales dedicados con resumen previo y motivos cerrados:** cada transición batch (`START`, `ENGRAVE`, `VERIFY`, `FAIL`, `INCIDENT`, `REPLACE`) y operación global (`FINISH`, `SUSPEND`) abre un diálogo explícito (`ProductionActionConfirmDialog`) que expone motivo cerrado (`WORK_PROBLEM_REASONS` / `CHECKED`), `expected`, `fingerprint`, UUID fijo y bytes UTF-8 antes de enviar.
4. **Inspección bajo clic explícito (`pieceHistory` + `pieceRead`):** la revisión autorizada de grupos e instrucciones se carga únicamente bajo gesto explícito del operador enlazada a `lines[i].instructions`, nunca en carga automática inicial ni por pieza.

## 7. Problemas detectados y resueltos

- **Condición de carrera post-escritura en `ContractWorkProductionClient.tsx`:** inicialmente `setWorkBusy(false)` y `setLastReceipt` se ejecutaban antes de concluir `await loadProductionWorkspace()`, lo que permitía pulsar una acción consecutiva inmediata con `version`/`fingerprint` anteriores (`409` en `86015` al pasar de `VERIFY` a `FAIL`). Se corrigió manteniendo `workBusy=true`, deshabilitando botones mientras `workBusy || isLoading` y emitiendo `setLastReceipt` solo tras completar la recarga fresca.
- **Clasificación errónea de liberación vigente `SUSPENDED` / `COMPLETED`:** se corrigió `classifyReleaseHistoryBadge` para no marcar como `SUPERSEDED` histórica una liberación `latest: true` que esté suspendida o finalizada, reservando la etiqueta `Sustituida (histórica)` exclusivamente para liberaciones realmente `SUPERSEDED`.
- **Reconciliación `work-recovery-409` en v17:** se corrigió la ventana previa en `ContractWorkApprovalClient.tsx` y `WorkApprovalDialogs.tsx` para mostrar estado «consultando» mientras recarga el servidor, ocultar lecturas previas y deshabilitar **Descartar propuesta obsoleta** hasta validar respuesta fresca.

## 8. Limitaciones

- **Entorno privado de ejecución:** la ruta `/personalizaciones/[sale]?vista=produccion` exige `APP_ENV=testing`, `ML_MODE=disabled` y `FRONTEND_TEST=private`; en producción devuelve `404`.
- **Navegador de verificación:** las pruebas reales de navegador se ejecutaron en Chromium Linux aislado (`lumaaudit132-browser:test`) contra `http://web:3000`; no se atribuyen a Microsoft Edge en host Windows.
- **Lotes mayores a 200 intervalos / 4096 bytes (`HTTP 413`) y `>50` unidades:** la validación de tope `4096` bytes UTF-8 se comprobó en pruebas unitarias de `work-production-contract.test.ts`, mediante la sonda `probe` (`UTF8 500 6089 413`) y con bloqueo cliente de `>200` intervalos en E2E; la orden `86020` de `500` piezas no requirió ni admitió mutación directa en tabla ni alteración del fixture para probar `>200` rangos en DOM sin aprobación/liberación previa del flujo de contrato.
- **Estado `HTTP 503` en memoria:** conforme a seguridad, el comando y UUID incierto residen únicamente en memoria de la pestaña activa; recargar o cerrar la pestaña obliga a consultar historial y estado antes de reintentar.

## 9. Recomendaciones para futuras iteraciones

1. Agregar `/favicon.ico` o su manejo estático en `apps/web/app/` en una futura iteración para evitar el `404` cosmético de consola en navegadores.
2. Evaluar en backend una operación auxiliar opcional de validación de rangos previos o paginado de grupo si los lotes superan habitualmente decenas de intervalos disjuntos por debajo del límite actual de `4096` bytes.
3. Proceder con la revisión del propietario en el entorno privado autorizado, la preparación del lanzador F12 por Codex y el checkpoint posterior correspondiente.

## 10. Pendientes de backend

- No se realizaron cambios en backend API, BFF, `@lumaes/contracts`, Prisma (`18` migraciones intactas), PostgreSQL, Redis, Worker ni WireMock; se conservaron íntegros todos los cambios locales previos de `F12.6` y `UI v15–v17`.
- El contrato `POST /api/admin/catalog` mantiene el límite estricto de `4096` bytes UTF-8 por petición, por lo que lotes muy fragmentados en un único `workApply` continúan requiriendo rangos compactos.
- En el historial completo de `workHistory` cuando existan múltiples liberaciones previas, el filtrado por serie depende únicamente de las referencias verificadas disponibles en eventos (`release` en `details`).
