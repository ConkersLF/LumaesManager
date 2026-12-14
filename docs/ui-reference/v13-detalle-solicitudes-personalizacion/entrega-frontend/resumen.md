# Resumen de entrega UI/UX `v13-detalle-solicitudes-personalizacion`

## 1. Cambios implementados

Se amplió el detalle comercial de pedido `/pedidos/contrato/[external]` incorporando la vista secundaria de solo lectura **Personalización e historial** mediante pestañas accesibles (`tablist` / `tabpanel` con soporte de teclado `ArrowLeft`, `ArrowRight`, `Home`, `End`), manteniendo **Información general** (`v08`) como vista predeterminada, conservando íntegros todos los parámetros de retorno `?volver=...` hacia `/pedidos?fuente=contrato...` y sin modificar `/pedidos/[id]` ni `AppShell`:

- **Navegación secundaria y carga perezosa (`page.tsx`, `ContractOrderDetailClient.tsx`)**:
  - Lectura de `?vista=personalizacion` en servidor (`app/pedidos/contrato/[external]/page.tsx`) para soportar acceso directo y recarga en la nueva pestaña.
  - Sincronización segura de la URL mediante `window.history.replaceState` preservando los criterios de regreso de `v07` (`volver`), sin generar lecturas anticipadas a `POST /api/admin/catalog` mientras permanece activa la pestaña **Información general** ni encadenar consultas duplicadas en **Actualizar consulta**.
  - Aislamiento de fallos entre fuentes: un error `503` o `404` exclusivo de personalización conserva los datos válidos de `v08`, mientras `401`, `403` o una invariante de seguridad inválida abortan peticiones en vuelo y limpian toda la información protegida. Asimismo, ante fallos en la consulta principal de la venta se restablece el estado de carga para que el botón **Actualizar consulta** permanezca habilitado.
- **Contratos, validación de invariantes y presentadores de dominio (`catalog-contract.ts`, `order-personalization-contract.ts`)**:
  - Extensión de `CatalogCommandOpKind` con `'personalizationRead'` y exportación de `isValidResolution` desde `apps/web/lib/catalog-contract.ts` sin alterar las operaciones `v11`/`v12`.
  - Consumo estricto de `POST /api/admin/catalog` mediante operaciones pasivas exclusivamente: `orderPersonalization` (`LocalOrderHistory`), `decisionCurrent` y `decisionHistory` (`LocalDecision`), `sendHistory` (`LocalSendHistory`) y consulta opcional bajo demanda de `templateDetail` sobre `records.template`.
  - Validación de `source === 'contract'`, `commercial === false`, `automationAllowed === false`, coincidencia exacta de `parsed.sale` con la venta consultada, conservación textual de identificadores grandes y cantidades decimales sin `Number`, formato temporal explícito en `America/Mexico_City` y mapeo completo al español para clasificaciones (`engraving`, `standard`, `unknown`, `ambiguous`), los 11 estados de `DecisionStatus`, los estados de `SendStatus` y códigos de motivo del motor.
  - Regla conservadora de vigencia de borradores (`resolveDecisionDraftPresentation`): muestra el texto plano únicamente cuando no está invalidado, no es `STALE`, no venció en servidor ni por reloj cliente respecto a `expires` y `draft` no es nulo; de lo contrario presenta `Borrador no disponible` sin reconstruir texto desde plantillas ni historial.
- **Panel de personalización e historial (`ContractOrderPersonalizationPanel.tsx`)**:
  - **Selector y paginación por evaluación**: soporta varias evaluaciones en página con selector accesible y paginación desde servidor (`5`, `10`, `20`, `50` registros por página), ajustando rango ante desplazamientos de servidor sin mezclar decisiones o intenciones de evaluaciones distintas.
  - **Evaluación de personalización**: muestra UUID de solicitud, referencia de paquete compartido cuando existe, resumen textual de las 4 clasificaciones (`Con grabado`, `Estándar`, `Desconocida`, `Ambigua`), unidades totales de la evaluación y tabla/tarjetas por línea indicando explícitamente cuándo una línea pertenece a `Orden actual` frente a `Otra orden del paquete`.
  - **Decisión registrada, borrador e historial**: muestra motivo, plantilla vinculada (con consulta bajo demanda `Ver metadatos de plantilla`), fechas CDMX, texto vigente o `Borrador no disponible`, historial expandible con botones opcionales `Consultar decisión vigente` (`decisionCurrent`) y `Cargar historial (hasta 50)` (`decisionHistory`).
  - **Historial de contacto e incertidumbre (`UNCERTAIN`)**: lista todas las intenciones vinculadas por `sends.decision ↔ records.id`, distingue `Plantilla del intento: v{templateVersion}` respecto a decisiones posteriores, despliega auditoría cronológica con botón bajo demanda `Consultar sendHistory`, aclara que `CONFIRMED` corresponde exclusivamente al proveedor privado del ensayo, y muestra la advertencia destacada ante `UNCERTAIN` sin botones de reenvío, envío manual ni anulación.

## 2. Archivos modificados y creados

### Código productivo y pruebas en `apps/web/`
- `apps/web/lib/catalog-contract.ts` (modificado): incorporación de `'personalizationRead'` en `CatalogCommandOpKind` y mensajes HTTP en `classifyCatalogHttpError`; exportación de `isValidResolution`.
- `apps/web/lib/order-personalization-contract.ts` (creado): constructores de comandos pasivos (`buildOrderPersonalizationCommand`, `buildDecisionReadCommand`, `buildSendHistoryCommand`), decodificadores estrictos (`decodeOrderPersonalizationPayloadText`, `decodeDecisionRecordsPayloadText`, `decodeSendHistoryPayloadText`), validación conservadora de borradores (`resolveDecisionDraftPresentation`), clientes (`postOrderPersonalization`, `postDecisionRead`, `postSendHistory`) y presentadores en español.
- `apps/web/lib/order-personalization-contract.test.ts` (creado): 5 suites de pruebas unitarias sobre parámetros pasivos y retorno `?volver=`, decodificación `LocalOrderHistory` multipágina con cantidades e IDs grandes, caducidad conservadora de borradores, etiquetas de estados/motivos y errores HTTP `400/401/403/404/409/413/503` más fallo de red.
- `apps/web/components/ContractOrderPersonalizationPanel.tsx` (creado): componente completo de **Personalización e historial** con diseño compacto en dos columnas en escritorio y tarjetas apiladas en móvil/tableta, sin polling ni escrituras.
- `apps/web/components/ContractOrderDetailClient.tsx` (modificado): pestañas secundarias **Información general** y **Personalización e historial** con navegación por teclado, sincronización de `?vista=personalizacion`, botón compartido `Actualizar consulta` sin lecturas duplicadas y limpieza de seguridad ante `401`/`403`/invariantes inválidas.
- `apps/web/app/pedidos/contrato/[external]/page.tsx` (modificado): lectura controlada de `?vista=personalizacion` para inicializar la pestaña correspondiente.

### Documentación de entrega UI/UX
- `docs/ui-reference/README.md` (modificado): registro de `v13-detalle-solicitudes-personalizacion` en el índice de versiones.
- `docs/ui-reference/v13-detalle-solicitudes-personalizacion/entrega-frontend/resumen.md` (creado): este informe de entrega.
- `docs/ui-reference/v13-detalle-solicitudes-personalizacion/entrega-frontend/capturas/` (creado): 21 capturas reales verificadas.

## 3. Validaciones ejecutadas y resultados

### Compilación, análisis estático y regresión en `lumareg102` (tras última edición productiva)
- `./scripts/frontend-testing.ps1 build` (`lumaui102:test`) y `./scripts/frontend-testing.ps1 build -Regression` (`lumareg102:test`): exit `0` (`Next.js 16.4.6`).
- `./scripts/frontend-testing.ps1 test -Regression`: exit `0`:
  - `pnpm typecheck`: aprobado en los proyectos configurados.
  - `pnpm lint`: aprobado sin errores.
  - `pnpm exec vitest run --no-file-parallelism`: **33 archivos de prueba aprobados / 563 pruebas aprobadas / 0 fallos** (558 previas + 5 pruebas nuevas en `apps/web/lib/order-personalization-contract.test.ts`).
- `./scripts/frontend-testing.ps1 scenarios -Regression`: **`79 / 79` escenarios históricos aprobados**.

### Pruebas reales en navegador Chromium y BFF (`lumaui102`, sin interceptar respuestas HTTP)
- **Perfil `normal` (`normal_suite`, tras última edición y rebuild)**:
  - **Cargas, teclado y retorno**: pestaña predeterminada **Información general** (`v08`) sin llamadas a `/api/admin/catalog` ni en carga ni al pulsar `Actualizar consulta`; cambio por teclado (`ArrowRight`) a `?vista=personalizacion` manteniendo `?volver=`; recarga directa sobre `?vista=personalizacion`; regreso a `/pedidos?fuente=contrato&status=paid` (`1–10 de 18 órdenes filtradas`).
  - **Cero polling ni lecturas duplicadas**: espera pasiva con 0 peticiones extra y actualización general en pestaña activa ejecutando exactamente 1 `GET /api/admin/sales/{external}` + 1 `POST /api/admin/catalog` (`orderPersonalization`).
  - **Cobertura de estados persistidos reales (identificadores localizados mediante `sendPage`, `decisionReview` y `sales` sin hardcodear)**:
    - Venta conocida sin evaluación (`9007199254740993123`, `total=0`, `pack=801`): `Sin evaluaciones registradas`.
    - Borrador vigente fresco (`DRAFT_READY` + `PREPARED`) tras seed reciente y consulta bajo demanda de metadatos de plantilla (`templateDetail` -> `Grabado general · v9`).
    - Confirmada ficticia (`CONFIRMED`) con lecturas bajo demanda `decisionCurrent`, `decisionHistory` y `sendHistory` y 6 transiciones de auditoría.
    - Incertidumbre (`UNCERTAIN`): banner destacado `Resultado incierto... Los reenvíos automáticos permanecen bloqueados`, 0 botones de reenvío/anulación.
    - Estados adicionales verificados: `REJECTED` (`Rechazada`), `BLOCKED` (`Bloqueada`), `MANUAL_REVIEW` (`Revisión manual`), `ALREADY_REQUESTED` (`Solicitud previa`), `WAITING_PAYMENT` (`9007199254740993127`, `Esperando pago` y `Borrador no disponible`), `CANCELLED` (`9007199254740993128`, `Venta cancelada` y `Borrador no disponible`) y `WAITING_DATA` (`9007199254740993132`, `Información insuficiente`).
  - **Responsividad y temas**: cero desbordamiento horizontal en `1920x1080`, `1366x768`, `820x1024`, `390x844` (controles táctiles `>= 44px`) y `320x640`; tema claro y oscuro validados.
  - **No regresión de rutas existentes**: `/`, `/pedidos` (`v07`), `/pedidos/demo-order-ship-overdue`, `/productos` (`v11`), `/productos?fuente=contrato&vista=plantillas` (`v12`), `/integracion/mercadolibre?vista=monitoreo` (`v09`) y `/laboratorio`.
  - **Aislamiento de host y errores reales de infraestructura**: `Host: localhost:3000` en SSR `/pedidos/contrato/...` y `POST /api/admin/catalog` bloqueados con HTTP `403`; corte real `./scripts/frontend-testing.ps1 cut` (`403`) + `resume` (`200`); paro real de `lumaui102-api-1` (`503` con botón `Actualizar consulta` recuperado y sin simular `total=0`) + arranque `healthy` + `Reintentar consulta` (`200`); logout real (`401` limpiando datos protegidos).
  - **Ausencia de efectos secundarios (comparación SQL + WireMock antes vs. después de `normal_suite`)**: `catalogEvaluation: 140 === 140`, `decisionRecordTotal: 140 === 140`, `decisionRecordInvalidated: 130 === 130`, `decisionStates` sin cambios (`ALREADY_REQUESTED 14, BLOCKED 14, CANCELLED 14, DRAFT_READY 56, MANUAL_REVIEW 14, WAITING_DATA 14, WAITING_PAYMENT 14`), `sendIntent: 56 === 56`, `sendKey: 168 === 168`, `sendAudit: 266 === 266`, `sendStates` sin cambios (`CONFIRMED 14, PREPARED 14, REJECTED 14, UNCERTAIN 14`) y **`WIREMOCK=0`**.
- **Perfiles `empty` y `exceptions` + restauración final**:
  - `empty`: `EMPTY V13 404 SUITE PASS` confirmando HTTP `404` (`Orden no disponible`) sobre venta inexistente sin desviar al Laboratorio.
  - `exceptions`: `EXCEPTIONS V13 SUITE PASS` validando lectura y alerta `UNCERTAIN`.
  - Restauración explícita al perfil `normal` y validación final con `./scripts/frontend-testing.ps1 check -Data normal` (`Chromium BFF SQL OK normal 54`).
- **Cobertura exclusiva en pruebas unitarias (`order-personalization-contract.test.ts`)**: respuestas `409`/`413`/JSON inválido/`commercial: true`/`automationAllowed: true`/venta distinta, caducidad por reloj local sobre texto aún presente en respuesta, paginación multipágina (`total: 25`, `page: 1..3`) con líneas de múltiples órdenes en un paquete compartido y los estados `NOT_REQUIRED` y `ALREADY_PROVIDED` (ausentes en los fixtures actuales de `seed`).

## 4. Galería de capturas de evidencia (`./capturas/`)

- Vista predeterminada `v08` (`Información general`) y venta conocida sin evaluaciones (`9007199254740993123`): ![Vista general v08](./capturas/01-escritorio-general-v08-1920x1080.png) y ![Sin evaluaciones](./capturas/01b-escritorio-sin-evaluacion-1920x1080.png)
- Borrador vigente con metadatos de plantilla (`DRAFT_READY` + `PREPARED`): ![Borrador vigente](./capturas/02-borrador-vigente-escritorio-1920x1080.png)
- Confirmada en ensayo privado con auditoría e historial (`CONFIRMED`): ![Confirmada y auditoría](./capturas/03-confirmada-y-historial-1920x1080.png)
- Resultado incierto sin botones de reenvío (`UNCERTAIN`): ![Resultado incierto](./capturas/04-incertidumbre-1920x1080.png)
- Rechazada (`REJECTED`), Revisión manual (`MANUAL_REVIEW`) y Cancelada con clasificación ambigua y borrador nulo (`CANCELLED`): ![Rechazada](./capturas/05a-rechazada-1920x1080.png), ![Revisión manual](./capturas/05b-revision-manual-1920x1080.png) y ![Cancelada borrador nulo](./capturas/05c-cancelada-borrador-nulo-1920x1080.png)
- Portátil `1366x768`, tableta `820x1024`, móvil `390x844` y `320x640`: ![Portátil](./capturas/06-portatil-1366x768.png), ![Tableta](./capturas/07-tableta-820x1024.png), ![Móvil 390x844](./capturas/08-movil-390x844.png) y ![Móvil 320x640](./capturas/08b-movil-320x640.png)
- Tema oscuro en escritorio y móvil: ![Oscuro escritorio](./capturas/09-oscuro-escritorio-1920x1080.png) y ![Oscuro móvil](./capturas/09b-oscuro-movil-390x844.png)
- Regreso a bandeja `v07` conservando filtros: ![Regreso v07 con filtros](./capturas/10a-regresion-v07-con-filtros-1920x1080.png)
- Corte `403`, paro `503`, recuperación `200`, sesión expirada `401`, perfil `empty` (`404`) y perfil `exceptions`: ![Corte 403](./capturas/11a-corte-403-real-1920x1080.png), ![Error 503](./capturas/11b-error-503-real-1920x1080.png), ![Recuperación 200](./capturas/11c-recuperacion-200-1920x1080.png), ![Sesión 401](./capturas/11d-error-401-real-1920x1080.png), ![Perfil empty 404](./capturas/12a-perfil-empty-404-real-1920x1080.png) y ![Perfil exceptions](./capturas/12b-perfil-exceptions-1920x1080.png)

## 5. Diferencias respecto a la referencia visual

- **Pestaña predeterminada en `/pedidos/contrato/[external]`**: en producción se abre **Información general** por defecto para conservar intacto el flujo `v08`, mientras `referencia.html` inicia en la segunda pestaña únicamente para ilustrar la novedad (`?vista=personalizacion`).
- **Selector y tamaño de página reales**: se muestran todas las evaluaciones disponibles de cada página con tamaño configurable (`5`, `10`, `20`, `50`; predeterminado `10`), eliminando los controles demostrativos del HTML autónomo.
- **Datos reales persistidos**: los estados, clasificaciones, identificadores UUID, metadatos de plantilla (`templateDetail`) y transiciones `sendAudit` provienen exclusivamente del BFF y del seed privado, sin los valores estáticos de demostración.

## 6. Problemas detectados y resueltos durante la verificación

- Al probar el paro real de `lumaui102-api-1` (`503`) durante una actualización, el desmontaje inmediato del panel de personalización dejaba bloqueado en `Actualizando…` el botón superior del contenedor padre; se limpió `personalizationLoading` tanto al fallar `loadDetail` como al desmontar el panel hijo (`11b`).
- En `order-personalization-contract.ts` se agregaron las traducciones faltantes observadas en fixtures reales (`contact_manual_review`, `contact_blocked`) y se ajustó la nota inferior de vigencia en `DecisionAndDraftCard` para reflejar correctamente estados sin borrador (`CANCELLED`, `MANUAL_REVIEW`).
- Se corrigió la aserción E2E de `9007199254740993132` (`WAITING_DATA` / `Información insuficiente` en lugar de `WAITING_CONVERSATION`) y se comprobó que el host no autorizado `localhost:3000` sobre `/pedidos/contrato/...` responde directamente HTTP `403`.

## 7. Limitaciones

- Los perfiles de seed actuales (`normal` y `exceptions`) generan como máximo `1` evaluación por venta, sin casos multi-evaluación en base de datos ni órdenes con decisión `NOT_REQUIRED` o `ALREADY_PROVIDED`; esos escenarios quedaron cubiertos mediante pruebas unitarias de contrato (`order-personalization-contract.test.ts`).
- En el contenedor de navegador Linux (`lumaui102-browser:test`) `/usr/bin/chromium` renderiza la pila sans con `Liberation Mono`, Edge interactivo no está disponible en la red aislada y se utilizó `pwsh.exe` junto con contenedores Docker por ausencia de `node_modules` locales en el host Windows.
- En ancho `320x640` se conserva intacto el truncamiento preexistente de `AppShell.tsx` en la barra móvil inferior (`Integrac...`), fuera del alcance de `v13`.

## 8. Recomendaciones para futuras iteraciones

- Al desarrollar **UI v14** (monitoreo de automatizaciones y revisión operativa sobre `sendPage` y `decisionReview`), enlazar las filas de órdenes directamente hacia `/pedidos/contrato/[external]?vista=personalizacion` manteniendo aislamiento estricto de origen y pruebas de no regresión.

## 9. Pendientes de backend

- No se modificaron API, BFF, contratos compartidos, Prisma ni migraciones (`14` migraciones y respaldo `.local/lumaui102/backup-pre-f115.dump` conservados íntegros).
- Si se requiere en el futuro probar en seed perfiles con más de una evaluación histórica por orden o con estados `ALREADY_PROVIDED`/`WAITING_CONVERSATION`/`NOT_REQUIRED`, deberá ampliarse explícitamente `scripts/frontend-data.cjs` fuera del alcance frontend.
