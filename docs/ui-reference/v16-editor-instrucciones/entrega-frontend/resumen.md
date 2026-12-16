# Entrega Frontend · UI/UX v16 (`v16-editor-instrucciones`)

## 1. Cambios implementados

Se implementó el editor administrativo de **Instrucciones de grabado** en la ruta `/personalizaciones/[sale]?vista=instrucciones`, integrado con la bandeja **UI v15** (`/personalizaciones`) mediante retorno interno validado (`desdeBandeja`), respetando estrictamente los contratos de `POST /api/admin/catalog`, aislamiento de ambientes y custodia criptográfica sin cambios en backend ni BFF:

- **Nueva ruta `/personalizaciones/[sale]` con guardas de servidor (`requireAdmin`, `isLabAuthorizedEnv`, `isContractSalesAuthorizedServer`):**
  - En producción (`!isLabAuthorizedEnv()`), devuelve `404`.
  - Fuera del perfil privado autorizado (`!isContractSalesAuthorizedServer`), muestra estado bloqueado sin emitir solicitudes a `/api/admin/catalog`.
  - En el perfil privado autorizado (`testing` + `ML_MODE=disabled` + `FRONTEND_TEST=private` + `host=web:3000`), valida que `sale` cumpla `^[1-9]\d{0,29}$`, sanitiza `?desdeBandeja=` con `parseSafePersonalizationsReturnHref` (aceptando exclusivamente rutas `/personalizaciones` con sus parámetros permitidos y descartando URLs externas o rutas ajenas como `/pedidos`) y monta `ContractPieceEditorClient` acompañado de `loading.tsx`.
- **Integración bidireccional con UI v15 (`/personalizaciones`):**
  - `apps/web/app/personalizaciones/page.tsx` lee los parámetros iniciales de query (`parseInitialBoardBrowserState`) y `ContractPersonalizationsBoard.tsx` sincroniza en URL filtros, búsqueda, orden (`sort`), página (`page`) y tamaño (`size`) mediante `buildBoardBrowserQuery`.
  - En el panel lateral de UI v15 se incorporó la acción **Editar instrucciones** (`buildBoardEditorHref`), enlazando a `/personalizaciones/[sale]?vista=instrucciones&desdeBandeja=...` de forma totalmente independiente del parámetro `volver` reservado para `v08`.
- **Distribución del editor (`ContractPieceEditorClient.tsx`) adaptada a escritorio (`2xl`, 3 columnas), portátil (`lg`, 2 columnas) y móvil (`< lg`, apilada):**
  - **Encabezado e indicadores superiores:** cinta permanente de ambiente controlado (`Contrato de prueba`, `Testing`, `Comercial deshabilitado`, `Automatización deshabilitada`), migas de retorno a Personalizaciones, acciones `Ver pedido` (v08), `Historial (v13)`, `Actualizar` y `Editar instrucciones`, y 5 tarjetas KPI (`Venta`, `Unidades elegibles`, `Asignadas (cobertura)`, `Suficientes`, `Pendientes / Incompletas`).
  - **Área de contexto (columna izquierda):** selector de líneas (`pieceList` + `assessmentPreview`, limpiando estado previo y abortando peticiones anteriores al cambiar de línea), metadatos de mensajes del comprador (`replyPage`) con consulta explícita bajo demanda (`Consultar contenido` -> `replyContent`; `Consultar referencias` -> `replyFiles`, mostrando estado `UNVERIFIED` / `BLOCKED` sin descargas binarias, previsualización ni renderizado SVG), e historial inmutable de revisiones (`pieceHistory`, consulta histórica de solo lectura sin sobrescribir `v_current` y acción `Usar vX como borrador nuevo`).
  - **Área de plan y composición efectiva (columna central):** pestañas `Compartido`, `Grupos` e `Individuales`, selector paginado de unidades vía `assessmentUnits` (filtros `Todas`/`Incompletas`/`Completas`/`Con archivo`, tamaños `20`/`50` y salto por ordinal), sin consultar `pieceRead` cuando aún no existe plan guardado (`v0`). Al seleccionar una pieza se consulta `pieceRead` y se renderiza `effective` (`fields`, `origin`, `replaced`) directamente desde el servidor sin recalcular prioridades en el navegador, distinguiendo explícitamente `UNAVAILABLE` y `DAMAGED` frente a plan vacío.
  - **Área de validación (columna derecha):** requisitos aplicables de la regla, suficiencia calculada por el servidor con advertencia permanente de que **no autoriza ni aprueba producción**, consulta bajo demanda de evaluación persistida (`Consultar evaluación persistida` -> `assessmentCurrent` + `assessmentHistory`) y motivos de revisión (`STALE`, `MISSING_*`, `CONFLICT`, `MESSAGE_REVIEW`, etc.) con acceso directo a la primera pieza pendiente. No se ejecutan `evaluate`, `assessmentSave` ni `workApply` al cargar ni desde el editor.
- **Diálogos versionados de escritura (`PieceEditorDialogs.tsx` y `apps/web/lib/piece-editor-contract.ts`):**
  - **`PlanEditDialog`:** edita el plan completo (`common`, `groups` en rangos inclusivos ordenados sin traslape, `units` individuales sin repetidos y vinculación de avisos `CORRELATED`). Antes de guardar ejecuta explícitamente `evaluate` para obtener `request` y envía `pieceSave` completo (`expected` exacto, `reason`, `plan`, `notices`), advirtiendo cuando existen evaluaciones o liberaciones previas que requerirán nueva revisión/reinicio en `v17`. Ante `409` recarga el estado vigente del servidor conservando intacto el borrador local; ante `413` (>4096 bytes UTF-8) bloquea sin truncar; ante `503`/red (tanto en `evaluate` como en `pieceSave`) conserva la propuesta local, bloquea el reintento automático y habilita `Consultar estado vigente en servidor`.
  - **`ImportNamesDialog`:** limpia y previsualiza en servidor (`evaluate` + `piecePreview`) antes de habilitar `Confirmar importación` (`pieceSave` con huella `confirm`, enviando el cuerpo original sin sustituir `plan`). Conserva duplicados textuales, comas internas y acentos sin fusionar; detecta colisiones locales con excepciones individuales previas (`units`); mide el tamaño JSON UTF-8 en vivo y rechaza >4096 bytes (`HTTP 413`) sin dividir ni truncar; invalida inmediatamente la confirmación ante cualquier edición posterior; y ante `409` o `503`/red conserva la lista local.
  - **`SharedRequirementsDialog`:** ejecuta `pieceRequirements` sobre la regla compartida exigiendo casilla de confirmación explícita de alcance global entre ventas.
  - **Manejo de seguridad (`401`/`403`):** limpia inmediatamente planes, mensajes descifrados, historial y borradores en memoria y ofrece enlace seguro a `/login`.

## 2. Archivos modificados

### Código productivo y pruebas en `apps/web/`
- [catalog-contract.ts](../../../../apps/web/lib/catalog-contract.ts) (modificado: clases de error/operación `pieceRead`, `pieceWrite`, `pieceImport` y mensajes HTTP específicos para `409`/`413`/`503`)
- [personalization-board-contract.ts](../../../../apps/web/lib/personalization-board-contract.ts) (modificado: estado serializable `BoardBrowserState`, `parseInitialBoardBrowserState`, `buildBoardBrowserQuery`, `buildBoardEditorHref` y validador `parseSafePersonalizationsReturnHref`)
- [personalization-board-contract.test.ts](../../../../apps/web/lib/personalization-board-contract.test.ts) (modificado: prueba de round-trip `desdeBandeja` y rechazo de open-redirect)
- [piece-editor-contract.ts](../../../../apps/web/lib/piece-editor-contract.ts) (nuevo: tipos locales, validadores de plan/importación/requisitos, medición UTF-8 de cuerpo JSON y decodificadores BFF estrictos)
- [piece-editor-contract.test.ts](../../../../apps/web/lib/piece-editor-contract.test.ts) (nuevo: 7 pruebas unitarias sobre validación estructural, colisiones, límite UTF-8 de 4096 B, HMAC/preview-confirm y barrera de errores)
- [ContractPersonalizationsBoard.tsx](../../../../apps/web/components/ContractPersonalizationsBoard.tsx) (modificado: sincronización de filtros/orden/página en URL y enlace **Editar instrucciones** en el drawer)
- [page.tsx](../../../../apps/web/app/personalizaciones/page.tsx) (modificado: lectura de `searchParams` iniciales de UI v15)
- [PieceEditorDialogs.tsx](../../../../apps/web/components/PieceEditorDialogs.tsx) (nuevo: `PlanEditDialog`, `ImportNamesDialog` y `SharedRequirementsDialog`)
- [ContractPieceEditorClient.tsx](../../../../apps/web/components/ContractPieceEditorClient.tsx) (nuevo: interfaz completa de contexto, plan, composición efectiva y validación)
- [page.tsx](../../../../apps/web/app/personalizaciones/[sale]/page.tsx) (nuevo: ruta protegida `/personalizaciones/[sale]`)
- [loading.tsx](../../../../apps/web/app/personalizaciones/[sale]/loading.tsx) (nuevo: esqueleto de carga SSR para el editor)

### Documentación de entrega en `docs/ui-reference/`
- [README.md](../../README.md) (actualizado con fila `v16-editor-instrucciones`)
- [resumen.md](./resumen.md) (este documento)
- Capturas en `./capturas/`:
  - `01-editor-suficiencia-86003-1920x1080.png`
  - `02-editor-grupos-86017-1920x1080.png`
  - `03-mensajes-archivos-86019-1920x1080.png`
  - `04-editor-portatil-1366x768.png`
  - `05-editor-tableta-820x1024.png`
  - `06-editor-movil-390x844.png`
  - `07-editor-oscuro-1920x1080.png`
  - `08-edicion-plan-86001-1920x1080.png`
  - `09-historial-revisiones-86001-1920x1080.png`
  - `10-conflicto-409-preservado-1920x1080.png`
  - `11-importacion-413-86020-1920x1080.png`
  - `12-importacion-preview-86020-1920x1080.png`

## 3. Validaciones ejecutadas y resultados

Todas las validaciones posteriores al último cambio en `apps/web/` se ejecutaron en el entorno aislado `lumaaudit132` (`scripts/audit-f12.ps1 -SubnetId 132 -Development`):

| Validación | Alcance | Resultado |
| --- | --- | --- |
| `audit-f12.ps1 build` + `services` | Compilación completa workspace (`packages/*`, Prisma client, `next build` incluyendo `/personalizaciones/[sale]`) y arranque de imágenes `lumaaudit132` / `lumaaudit132-browser` | Aprobado (código 0) |
| `audit-f12.ps1 test` | `pnpm typecheck` (7 proyectos), `eslint apps packages tests` (0 errores / 0 advertencias) y `vitest run` (`37` archivos, `710` pruebas, incluyendo `7` en `piece-editor-contract.test.ts` y `10` en `personalization-board-contract.test.ts`) | Aprobado (`37/37` archivos, `710/710` pruebas) |
| `audit-f12.ps1 scenarios` | `node /lab/lab.mjs test` sobre escenarios históricos | Aprobado (`79/79`) |
| `audit-f12.ps1 bff` + `visual` | Sonda BFF (`BFF 200 400 404 403 401 OK`) y recorrido visual de no regresión (`1366x768` y `390x844`, claro y oscuro) | Aprobado (`results 60 0 52 0`) |
| Recorrido E2E Chromium real — modo lectura (`f12`) | Round-trip `v15 -> v16 -> v15` (`86003`, preservando orden `asc` y tamaño `50`), defensa open-redirect `?desdeBandeja=https://evil.com`, orden estándar `86004` y cancelada `86013` con edición deshabilitada, `86016`, `86017` (grupos), `86018` (20 individuales), `86019` (mensajes/archivos bajo clic explícito con `UNVERIFIED` y `0` descargas, y `Consultar evaluación persistida`), matriz responsiva (`1920x1080`, `1366x768`, `820x1024`, `390x844` con 5 ranuras móviles y `320x640`, además de tema oscuro) | Aprobado (`{"ok":true,"mode":"read","opsCount":77,"opsSinceSelect":10}`, `0` errores de página, `0` desbordamientos horizontales) |
| Auditoría SQL y WireMock posterior a lectura | Comparación por fila y `md5` de todas las tablas públicas + WireMock | Aprobado (`wiremock_before=1251 -> wiremock_after_read=1251`; solo aumentaron `AdminSession`, `PieceAudit` (`+33`), `ReplyAudit` (`+1` por clic explícito en `86019`) y hash de `User`; `0` cambios en `PieceRevision`, `PieceRequirement`, `CatalogEvaluation`, `PieceAssessment`, `WorkEvent`, `DecisionRecord`, `SendIntent`, `SendKey`, `SendAudit`, `BuyerReply`, `ReplySource`) |
| Recorrido E2E Chromium real — modo escritura, concurrencia e importación (`f12`) | `86001` alta inicial `v1` -> `v2` con grupo y excepción, comprobación de pieza 2 efectiva desde servidor, recarga de página, consulta histórica `v1` en solo lectura; conflicto de concurrencia real `409` (`v2` UI vs `v3` servidor) conservando borrador; `86020` paginación de `500` unidades con salto a `250`, bloqueo `413` (`6101 > 4096 B`), vista previa de `20` nombres con duplicados/acentos/comas e invalidación inmediata tras editar, rechazo HMAC `409` del servidor ante `confirm` alterado e importación confirmada `20/500`; guardado de `SharedRequirementsDialog` (`pieceRequirements`) con validación de casilla obligatoria; y barrera `401` con limpieza de estado | Aprobado (`{"ok":true,"mode":"write","opsCount":90}`, `0` errores de página) |
| Auditoría SQL y WireMock posterior a escritura | Comparación por fila y `md5` tras corridas de escritura | Aprobado (`wiremock_before_write=1251 -> wiremock_after_write=1251`; solo cambiaron `AdminSession` `181->182`, `CatalogEvaluation` `2677->2684`, `PieceAudit` `3155->3196`, `PieceRequirement` `899->900`, `PieceRevision` `2299->2303` y hash `User`; `0` mutaciones en `WorkEvent=2998`, `DecisionRecord=1475`, `PieceAssessment`, `PieceSource`, `SendIntent=682`, `SendKey`, `SendAudit`, `BuyerReply=683` ni `ReplySource`) |
| Prueba real de indisponibilidad `503` y recuperación | Detención real de `lumaaudit132-api-1` durante `Guardar revisión completa` sobre `86001`, conservación de borrador, bloqueo de reintento automático, aparición de `Consultar estado vigente en servidor`, arranque del contenedor y desbloqueo explícito | Aprobado (`V16_503_WRITE_OUTAGE_AND_RECOVERY_OK`) |
| Restauración `f12` + `probe` + `stop` | Restauración limpia a `Testing snapshot ready f12`, sonda `audit-f12.ps1 probe` (`F126 BFF OK`) y detención segura conservando volúmenes y contenedores ajenos (`guacamole`, `lumaes-manager-*`, `lumaui102-*`) | Aprobado |

## 4. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. **Contratos reales sin motor local:** el HTML de referencia simulaba edición, cálculo de suficiencia y avisos en memoria del navegador; la implementación real consume exclusivamente `POST /api/admin/catalog` (`pieceList`, `assessmentPreview`, `replyPage`, `pieceHistory`, `assessmentUnits`, `pieceRead`, `evaluate` solo antes de escribir, `piecePreview`, `pieceSave`, `pieceRequirements`, `assessmentCurrent`, `assessmentHistory`, `replyContent` y `replyFiles`).
2. **Importación cifrada/firmada en dos pasos (`piecePreview` -> `pieceSave` + `confirm`):** se incorporó el medidor en vivo de bytes UTF-8 del JSON completo (`<= 4096 B`), la vista previa del servidor con advertencia de duplicados no fusionados, la detección local de colisiones con unidades existentes y la invalidación inmediata de `confirm` al modificar el borrador.
3. **Requisitos compartidos aislados en modal propio (`SharedRequirementsDialog`):** en lugar de guardar silenciosamente requisitos desde un panel inline, se separaron en un diálogo explícito con casilla de advertencia de alcance global entre ventas.
4. **Etiqueta compacta de suficiencia en móvil:** en lugar de renderizar la descripción textual larga dentro de la cápsula de estado superior, se muestra la etiqueta compacta (`getBoardAssessmentMeta`) arriba y la nota descriptiva completa con ajuste de línea en la tarjeta `Validación de suficiencia`.

## 5. Capturas de evidencia

### Vista principal de suficiencia (`86003`, escritorio `1920x1080`)
![Editor de instrucciones para venta 86003 en 1920x1080](./capturas/01-editor-suficiencia-86003-1920x1080.png)

### Planes por grupos (`86017`, `1920x1080`)
![Plan por grupos y origen Grupo en venta 86017](./capturas/02-editor-grupos-86017-1920x1080.png)

### Mensajes descifrados y referencias de archivo bajo acción explícita (`86019`, `1920x1080`)
![Mensajes y referencias no verificadas en venta 86019](./capturas/03-mensajes-archivos-86019-1920x1080.png)

### Vistas responsivas (`1366x768`, `820x1024`, `390x844`) y tema oscuro (`1920x1080`)
![Editor en portátil 1366x768](./capturas/04-editor-portatil-1366x768.png)
![Editor en tableta 820x1024](./capturas/05-editor-tableta-820x1024.png)
![Editor en móvil 390x844](./capturas/06-editor-movil-390x844.png)
![Editor en tema oscuro 1920x1080](./capturas/07-editor-oscuro-1920x1080.png)

### Edición completa, historial histórico `v1` y conflicto real `409` (`86001`)
![Diálogo de edición de plan completo en venta 86001](./capturas/08-edicion-plan-86001-1920x1080.png)
![Consulta histórica de revisión v1 en solo lectura](./capturas/09-historial-revisiones-86001-1920x1080.png)
![Alerta de conflicto 409 conservando el borrador local](./capturas/10-conflicto-409-preservado-1920x1080.png)

### Importación masiva (`86020`): bloqueo `413` y vista previa verificada
![Bloqueo por límite 413 al superar 4096 bytes UTF-8 en 86020](./capturas/11-importacion-413-86020-1920x1080.png)
![Vista previa verificada por el servidor en 86020](./capturas/12-importacion-preview-86020-1920x1080.png)

## 6. Problemas detectados y resueltos durante la iteración

- **Desbordamiento horizontal de `101 px` en `390x844`:** la primera ejecución E2E detectó que `CompactTag` (`whitespace-nowrap`) envolvía una oración descriptiva larga de `getAssessmentStatusShortNote` dentro de la primera tarjeta KPI. Se sustituyó por la etiqueta compacta `getBoardAssessmentMeta(assessment.status)` en el KPI y se movió la oración explicativa a un párrafo con salto normal dentro de `Validación de suficiencia`, logrando `0` desbordamiento incluso en `320x640`.
- **Bloqueo explícito tras HTTP `503` durante `evaluate` / `piecePreview`:** se completó `PieceEditorDialogs.tsx` para activar `outagePendingCheck` también cuando un `503`/fallo de red ocurre en la etapa previa de evaluación o previsualización, homologando el botón `Consultar estado vigente en servidor`.
- **Líneas iniciales sin plan (`86001` y `86020` en `v0`):** se evitó invocar `pieceRead` cuando `hasSavedPlan` es falso para no generar `404` espurios al abrir órdenes aún sin `PieceRevision`.

## 7. Limitaciones

- La ruta `/personalizaciones/[sale]` opera únicamente en el perfil privado de testing (`APP_ENV=testing`, `ML_MODE=disabled`, `FRONTEND_TEST=private`, `host=web:3000`); en producción devuelve `404`.
- Cualquier importación o plan completo cuyo cuerpo JSON exceda `4096` bytes UTF-8 queda bloqueado conforme al contrato (`HTTP 413`) sin fragmentar ni truncar en el navegador.
- No se implementaron acciones de aprobación (`assessmentSave`) ni liberación/producción (`workApply`), reservadas para `v17` y `v18`.
- En dos textos de ayuda en `ContractPieceEditorClient.tsx` (líneas `1320` y `1669`) aparecen comillas invertidas literales alrededor de nombres técnicos (`pieceRead`, `assessmentSave`, `workApply`) que son puramente cosméticas y no afectan la operación.

## 8. Recomendaciones para futuras iteraciones

- **UI v17 / v18:** incorporar las vistas o acciones dedicadas para guardar evaluación (`assessmentSave`) y aprobar/liberar/registrar trabajo en taller (`workApply` y reinicio integral explícito) reutilizando `/personalizaciones/[sale]` (`?vista=aprobacion` / `?vista=produccion`) y el parámetro validado `desdeBandeja`.
- En una pasada menor de pulido, reemplazar las comillas invertidas literales de las líneas `1320` y `1669` en `ContractPieceEditorClient.tsx` por elementos `<code>` como en el resto del componente.

## 9. Pendientes de backend

- No se realizaron cambios en backend, BFF, `@lumaes/contracts`, Prisma, Redis, Worker ni infraestructura; se conservaron intactos todos los cambios locales previos de `F12.6` y `UI v15`.
- Actualmente el límite de `4096` bytes UTF-8 del BFF/API restringe importar cientos de filas de texto largo en una sola petición (`86020` con 500 nombres); cualquier importación de 500 nombres en una sola acción requeriría ajuste del contrato/límite en servidor si se necesitara en el futuro.
