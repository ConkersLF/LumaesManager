# Resumen de entrega UI/UX `v14-monitoreo-automatizaciones`

## 1. Cambios implementados

Se amplió la pantalla existente `/integracion/mercadolibre` incorporando la tercera vista secundaria de solo lectura **Automatizaciones** (`?vista=automatizaciones`), conservando íntegras las vistas **Conexión de laboratorio** (`v06`, predeterminada) y **Monitoreo de contrato** (`v09`, `?vista=monitoreo`) sin agregar nuevas pestañas principales en `AppShell` ni controles de envío, reenvío o reactivación:

- **Navegación secundaria en el hub (`integration-monitor.ts`, `MercadoLibreIntegrationHub.tsx`)**:
  - Extensión de `IntegrationMonitorTab` con `'automations'` y soporte en `parseSafeIntegrationTab` para `?vista=automatizaciones`, manteniendo `Conexión de laboratorio` como pestaña predeterminada cuando `F05` está activo y conservando la navegación por teclado (`ArrowLeft`, `ArrowRight`, `Home`, `End`) sobre el `tablist` accesible.
  - Estado de carga y señal de actualización manual (`Actualizar consulta`) independientes para `Monitoreo de contrato` y `Automatizaciones`, sin consultas anticipadas al permanecer en otra vista y con restablecimiento limpio al desmontar.
  - En ausencia del perfil privado autorizado (`contractMonitorEnabled === false`), la pestaña **Automatizaciones** no llama al BFF y presenta un aviso de ámbito restringido.
- **Contratos pasivos, filtros CDMX y presentadores (`catalog-contract.ts`, `automations-monitoring-contract.ts`)**:
  - Incorporación de `'automationsRead'` en `CatalogCommandOpKind` y mensajes diferenciados por código HTTP en `classifyCatalogHttpError`.
  - Consumo exclusivo de operaciones pasivas sobre `POST /api/admin/catalog` (`sendPage`, `decisionReview`, `sendHistory`), verificando límite máximo de 4096 bytes UTF-8, `source === 'contract'`, `commercial === false`, `automationAllowed === false`, preservación textual de identificadores externos largos sin `Number` y validación de coincidencia `id`/`request` al consultar `sendHistory`.
  - Validación local estricta previa al BFF para filtros principales y avanzados (`state`, `sale`, `fromYmd`, `toYmd`, `request`, `id`, `reason`), conversión calendario dinámica en zona `America/Mexico_City` hacia límites `[from, to)` UTC con milisegundos (sin desplazamientos fijos ni falsas búsquedas por nombre de comprador) y bloqueo local de rangos invertidos sin tráfico de red.
  - Derivación de indicadores del conjunto filtrado completo mediante `groups` y `total` (`deriveSendPageIndicators`), excluyendo explícitamente `ACCEPTED` y `UNCERTAIN` de **Pendientes** (`PREPARED`, `QUEUED`, `RESERVED`, `VALIDATING`, `SENDING`), distinguiendo `oldestMs === null` entre `Sin pendientes` y `No disponible`, y presentando `consumer` e `interlock` (`unknown`) como **Desconocido**.
- **Vista de seguimiento e historial accesible (`ContractAutomationsView.tsx`)**:
  - Orden visual estructurado con franja permanente de testing/solo lectura, 3 señales operativas (`Consumidor`, `Interruptor de emergencia`, `Modo comercial`), formulario de filtros principales con sección avanzada plegable, 5 tarjetas de indicadores + resumen compacto de estados complementarios, tabla de escritorio / tarjetas en tableta y móvil, bloque diagnóstico (`oldestMs`, `duplicates`, `last`, `latest`), columna independiente **Decisiones para revisión** (`decisionReview`) con filtro propio de motivo exacto y advertencia permanente de incertidumbre, además de enlaces verificados con flecha SVG hacia UI `v13` (`/pedidos/contrato/[external]?vista=personalizacion`).
  - Panel lateral de historial (`sendHistory` bajo demanda) con gestión de foco al abrir (`Cerrar ×`), cierre con `Escape` y clic exterior, trampa de tabulación, scroll interno, retorno de foco al disparador y alerta destacada de bloqueo automático de reenvíos ante `UNCERTAIN`.
  - Protección de concurrencia con `AbortController` y secuencia de solicitud, recuperación automática si la paginación queda fuera de rango, limpieza total ante `401`/`403`/invariantes inválidas y conservación de fuentes válidas independientes ante fallos aislados `503`/`404`.

## 2. Archivos modificados y creados

### Código productivo y pruebas en `apps/web/`
- `apps/web/lib/integration-monitor.ts` (modificado): incorporación de la pestaña `'automations'` en `IntegrationMonitorTab` y `parseSafeIntegrationTab`.
- `apps/web/lib/integration-monitor.test.ts` (modificado): verificación de `?vista=automatizaciones` en `parseSafeIntegrationTab`.
- `apps/web/lib/catalog-contract.ts` (modificado): incorporación de `'automationsRead'` en `CatalogCommandOpKind` y `classifyCatalogHttpError`.
- `apps/web/lib/automations-monitoring-contract.ts` (creado): constructores de comandos (`buildSendPageCommand`, `buildDecisionReviewCommand`), decodificadores estrictos (`decodeLocalMonitoringPayloadText`, `decodeDecisionReviewPayloadText`, `decodeVerifiedSendHistoryPayloadText`), derivación de indicadores (`deriveSendPageIndicators`), clientes (`postSendPage`, `postDecisionReview`, `postAutomationsSendHistory`) y presentadores en español.
- `apps/web/lib/automations-monitoring-contract.test.ts` (creado): 8 pruebas unitarias sobre pestañas, fechas dinámicas CDMX, validaciones locales sin red, decodificación de conjuntos `> 50` filas, órdenes múltiples con IDs largos, exclusión de `ACCEPTED`/`UNCERTAIN` en pendientes, manejo de `oldestMs`, los 13 estados de envío, errores `400/401/403/404/409/413/503` y cancelación por `AbortController`.
- `apps/web/components/ContractAutomationsView.tsx` (creado): interfaz completa de solo lectura para seguimiento de automatizaciones, revisión independiente y drawer accesible de historial.
- `apps/web/components/MercadoLibreIntegrationHub.tsx` (modificado): integración de la tercera pestaña **Automatizaciones** (`#ml-tab-automations`) manteniendo intactas `Conexión de laboratorio` y `Monitoreo de contrato`.

### Documentación de entrega UI/UX
- `docs/ui-reference/README.md` (modificado): registro de `v14-monitoreo-automatizaciones` en el índice de versiones.
- `docs/ui-reference/v14-monitoreo-automatizaciones/entrega-frontend/resumen.md` (creado): este informe de entrega.
- `docs/ui-reference/v14-monitoreo-automatizaciones/entrega-frontend/capturas/` (creado): 25 capturas reales verificadas.

## 3. Validaciones ejecutadas y resultados

### Compilación, análisis estático y regresión en `lumareg102` (tras la última edición productiva)
- `./scripts/frontend-testing.ps1 build` (`lumaui102:test`) y `./scripts/frontend-testing.ps1 build -Regression` (`lumareg102:test`): exit `0` (`Next.js 16.4.6`).
- `./scripts/frontend-testing.ps1 test -Regression`: exit `0`:
  - `pnpm typecheck`: aprobado en los 7 proyectos configurados.
  - `pnpm lint`: `eslint apps packages tests` aprobado sin errores.
  - `vitest run --no-file-parallelism`: **34 archivos de prueba aprobados / 571 pruebas aprobadas / 0 fallos** (`563` previas + `8` pruebas nuevas en `apps/web/lib/automations-monitoring-contract.test.ts`, además de los 6 casos actualizados en `integration-monitor.test.ts`).
- `./scripts/frontend-testing.ps1 scenarios -Regression`: **`79 / 79` escenarios históricos aprobados**.

### Pruebas reales en navegador Chromium y BFF (`lumaui102`, sin interceptar respuestas HTTP)
- **Perfil `normal` (`normal_full`)**:
  - **Navegación y separación de pestañas**: carga inicial en `Conexión de laboratorio` (`v06`) sin llamadas a `/api/admin/catalog` ni `/api/admin/integration`; navegación con teclado (`ArrowRight`) a `Monitoreo de contrato` (`v09`, `?vista=monitoreo`) y a `Automatizaciones` (`v14`, `?vista=automatizaciones`), más recarga directa sobre `?vista=automatizaciones`.
  - **Cero polling ni duplicados**: espera pasiva de `2.5 s` con `0` peticiones adicionales y botón `Actualizar consulta` emitiendo exactamente `1` `sendPage` + `1` `decisionReview`. Coincidencia exacta contra PostgreSQL (`total: 4` intenciones y `2` decisiones vigentes en revisión).
  - **Filtros combinados, validación local y paginación**: rango CDMX invertido e identificador `0123` bloqueados en cliente con `0` llamadas BFF; filtros combinados de `Estado`, `Orden`, `Desde`/`Hasta (CDMX)` con límites UTC `[from, to)` y `Motivo exacto` sobre `UNCERTAIN`; filtro en `PREPARED`; estado vacío `200` (`CANCELLED`) distinto de error; tamaño de página `5` y restauración a `20`.
  - **Historial (`sendHistory`) y accesibilidad**: apertura de `UNCERTAIN` (`Ver historial`) con foco inicial en `Cerrar ×`, alerta destacada sin botones de reenvío/reactivación, cierre con `Escape` y retorno de foco al botón disparador; consulta e inspección cronológica de transición completa en `CONFIRMED`.
  - **Revisión independiente y enlace hacia `v13`**: filtrado independiente por motivo exacto (`contact_blocked`) en `Decisiones para revisión` verificando `0` recargas de `sendPage`; navegación desde orden verificada hacia `/pedidos/contrato/[external]?vista=personalizacion`, recarga y retorno del navegador.
  - **Responsividad y temas**: cero desbordamiento horizontal en `1920x1080`, `1366x768`, `820x1024` y `390x844` (con altura táctil `>= 44 px` y drawer móvil); en `320x640` cero desbordamiento en `#contenido-principal`; modo claro y modo oscuro validados.
  - **No regresión e aislamiento**: rutas `/`, `/pedidos`, `/productos`, `/productos?fuente=contrato&vista=plantillas` y `/laboratorio` operativas (`200`, cero errores reales de consola o página tras login); `Host: localhost:3000` bloqueado en SSR (`NEXT_HTTP_ERROR_FALLBACK;404` sin exponer vista) y `403` en `POST /api/admin/catalog`; `404` real verificado sobre UUID inexistente en `sendHistory`.
  - **Errores reales de infraestructura y recuperación**: corte real `cut` (`403` limpiando indicadores, intenciones y revisiones) + `resume` (`200`); paro real de `lumaui102-api-1` (`503` independiente en ambas columnas sin mostrar ceros falsos) + reanudación (`200`); cierre de sesión real `/api/auth/logout` (`401` limpiando datos protegidos).
  - **Comparación SQL y WireMock antes vs. después de `normal_full`**: `catalogEvaluation: 10 === 10`, `decisionRecordTotal: 10 === 10`, `decisionRecordInvalidated: 0 === 0`, `decisionStates` (`ALREADY_REQUESTED: 1, BLOCKED: 1, CANCELLED: 1, DRAFT_READY: 4, MANUAL_REVIEW: 1, WAITING_DATA: 1, WAITING_PAYMENT: 1`), `sendIntent: 4 === 4`, `sendStates` (`CONFIRMED: 1, PREPARED: 1, REJECTED: 1, UNCERTAIN: 1`), `sendKey: 216 === 216`, `sendAudit: 19 === 19` y **`wireMock: 0`**.
- **Perfiles `empty` y `exceptions` + restauración final a `normal`**:
  - `empty`: `200` vacío con `Pendientes=0`, `Pendiente más antigua: Sin pendientes`, `Desconocido` en señales, bandeja y revisión vacías (`catalogEvaluation: 0`, `sendIntent: 0`, `sendKey: 240 === 240`, `wireMockAfter: 0`).
  - `exceptions`: lectura real de intenciones, decisiones vigentes para revisión y no regresión de `Monitoreo de contrato` (`v09`) con alertas activas; SQL idéntico antes/después (`catalogEvaluation: 10`, `sendIntent: 4`, `sendKey: 252 === 252`, `sendAudit: 19 === 19`, `wireMockAfter: 0`).
  - Restauración explícita a `normal` (`Testing snapshot ready normal`) y validación final `./scripts/frontend-testing.ps1 check -Data normal` superada (`Chromium BFF SQL OK normal 54`).
- **Cobertura exclusiva en pruebas unitarias (`automations-monitoring-contract.test.ts`)**: conjuntos de paginación `> 50` registros (`total: 84`, página `2`, `size: 50`), intenciones con múltiples órdenes en un mismo arreglo `orders`, códigos HTTP `400`, `409` y `413` en el cliente, invariantes manipuladas (`commercial: true`, `automationAllowed: true`, `oldestMs < 0`, historial de otro `id`), `oldestMs: null` con `pending > 0` (`No disponible`), estados futuros no catalogados en `groups` / señales y todos los `13` estados del dominio `SendStatus`.

## 4. Galería de capturas de evidencia (`./capturas/`)

- No regresión `v06` y `v09` desde `/integracion/mercadolibre`: ![Conexión v06](./capturas/01-regresion-v06-conexion-1920x1080.png) y ![Monitoreo v09](./capturas/01b-regresion-v09-monitoreo-1920x1080.png)
- Escritorio `1920x1080` de **Automatizaciones**, filtros combinados CDMX, estado pendiente `PREPARED` y conjunto vacío por filtro (`200`): ![Escritorio Automatizaciones](./capturas/02-escritorio-automatizaciones-1920x1080.png), ![Filtros combinados](./capturas/03-filtros-combinados-1920x1080.png), ![Pendiente preparada](./capturas/04-pendiente-preparada-1920x1080.png) y ![Sin resultados](./capturas/04b-sin-resultados-filtro-1920x1080.png)
- Historial bajo demanda (`UNCERTAIN` sin reenvíos y `CONFIRMED` ensayo privado), filtro independiente en revisión y enlace hacia UI `v13`: ![Historial UNCERTAIN](./capturas/05-drawer-uncertain-1920x1080.png), ![Historial CONFIRMED](./capturas/06-drawer-confirmed-1920x1080.png), ![Revisión independiente](./capturas/07-revision-independiente-1920x1080.png) y ![Acceso v13](./capturas/08-navegacion-hacia-v13-1920x1080.png)
- Paginación tamaño `5`, portátil `1366x768`, tableta `820x1024`, móvil `390x844` (vista y drawer) y `320x640`: ![Paginación 5](./capturas/09-paginacion-size5-1920x1080.png), ![Portátil 1366x768](./capturas/10-portatil-1366x768.png), ![Tableta 820x1024](./capturas/11-tableta-820x1024.png), ![Móvil 390x844](./capturas/12-movil-390x844.png), ![Drawer móvil](./capturas/12b-movil-drawer-390x844.png) y ![Móvil 320x640](./capturas/12c-movil-320x640.png)
- Tema oscuro en escritorio y móvil: ![Oscuro escritorio](./capturas/13-oscuro-escritorio-1920x1080.png) y ![Oscuro móvil](./capturas/13b-oscuro-movil-390x844.png)
- Errores reales e infraestructuras (`403` corte, `503` API detenido, recuperación `200`, `401` logout) y perfiles `empty` / `exceptions`: ![Corte 403](./capturas/14a-corte-403-real-1920x1080.png), ![Error 503](./capturas/14b-error-503-real-1920x1080.png), ![Recuperación 200](./capturas/14c-recuperacion-200-real-1920x1080.png), ![Error 401](./capturas/14d-error-401-real-1920x1080.png), ![Perfil empty](./capturas/15a-perfil-empty-1920x1080.png), ![Perfil exceptions](./capturas/15b-perfil-exceptions-1920x1080.png) y ![No regresión v09 exceptions](./capturas/15c-regresion-v09-exceptions-1920x1080.png)

## 5. Diferencias respecto a la referencia visual

- **Tamaño de página predeterminado del contrato**: la aplicación inicia con tamaño `20` (frente a `5` de la maqueta ilustrativa) conservando el selector en `[5, 10, 20, 50]`.
- **Pestaña predeterminada de `/integracion/mercadolibre`**: se conserva `Conexión de laboratorio` (`v06`) como vista por defecto para evitar regresiones y lecturas no solicitadas al BFF, mientras `?vista=automatizaciones` accede directamente a esta pantalla.
- **Sin controles ni datos demostrativos**: se omitió la barra inferior de escenarios de `referencia.html`; todas las métricas, tablas y líneas temporales provienen en vivo de `POST /api/admin/catalog` (`sendPage`, `decisionReview`, `sendHistory`).
- **Indicador de confirmación en español**: siguiendo la tabla efectiva del requerimiento, `CONFIRMED` se etiqueta como **Confirmada en prueba** y `MANUAL_REVIEW` está habilitado por contrato (`@lumaes/contracts`).
- **Estados complementarios visibles**: además de las 5 tarjetas principales, se presenta una franja compacta de otros estados del conjunto filtrado (`Aceptadas`, `Canceladas`, `Obsoletas`, `Revisión manual` y total global) sin sumarlos a `Pendientes`.

## 6. Problemas detectados y limitaciones

- **Símbolo Unicode de enlace externo en Linux headless**: las primeras capturas en Chromium headless mostraban un glifo faltante (`□`) para `↗`; se sustituyó por un componente SVG (`ExternalLinkArrow`), corregido y verificado en una segunda compilación y corrida completa.
- **Cobertura de volumen y estados poco frecuentes en seed**: el seed actual genera `4` intenciones por generación (`PREPARED`, `CONFIRMED`, `REJECTED`, `UNCERTAIN`) y `2` decisiones vigentes en revisión (`BLOCKED`, `MANUAL_REVIEW`), por lo que casos con `> 50` intenciones reales, estados intermedios transitorios (`QUEUED`, `RESERVED`, `VALIDATING`, `SENDING`, `ACCEPTED`) o múltiples órdenes en una sola intención se cubrieron en pruebas unitarias de contrato (`automations-monitoring-contract.test.ts`).
- **Fuente tipográfica y barra móvil de `AppShell`**: en `lumaui102-browser:test` Linux el navegador renderiza texto sans con `Liberation Mono`, y en ancho `320x640` se conserva sin tocar el truncamiento preexistente de `Integrac...` en `AppShell.tsx`.

## 7. Recomendaciones para futuras iteraciones

- Al reanudar el trabajo backend con Codex (`F11.5.1` / `F12` / `F13`), consolidar primero el bloque `F11.5 + UI v11–v14` desde este estado limpio y posteriormente conectar latidos durables de `consumer` e `interlock` en `LocalMonitoring` manteniendo invariantes de solo lectura/corte explícito.

## 8. Pendientes de backend

- No se modificaron API, BFF, `@lumaes/contracts`, Prisma, Worker, scripts Docker ni `.bat` (`14` migraciones y respaldo `.local/lumaui102/backup-pre-f115.dump` conservados íntegros).
- `consumer` e `interlock` continúan reportándose como `unknown` hasta que backend implemente latidos durables y estado autoritativo de corte operativo (`pendientes.md`).
