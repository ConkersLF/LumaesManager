# Resumen de entrega UI/UX `v12-plantillas-mensajes`

## 1. Cambios implementados

Se implementó el módulo **Plantillas de mensajes** dentro de la pantalla existente `/productos` (`apps/web/components/ProductsHubClient.tsx` + `apps/web/components/ContractTemplatesView.tsx` + `apps/web/lib/template-contract.ts` + `apps/web/lib/catalog-contract.ts`), sin agregar pestañas nuevas en `AppShell` y conservando como vista predeterminada **Catálogo de contrato** (`v11`) en el entorno autorizado y **Reglas del laboratorio** (`v04`) fuera de él:

- **Navegación interna y sincronización de URL en `/productos`**:
  - Tres pestañas accesibles (`tablist` / `tabpanel` con soporte `ArrowLeft`, `ArrowRight`, `Home`, `End`):
    1. `Catálogo de contrato` (`?fuente=contrato`)
    2. `Plantillas de mensajes` (`?fuente=contrato&vista=plantillas`)
    3. `Reglas del laboratorio` (`?fuente=laboratorio`)
  - Botón compartido `Actualizar consulta` en cabecera para las vistas `Catálogo de contrato` y `Plantillas de mensajes`, deshabilitado durante lecturas activas.
  - Aislamiento estricto por pestaña y por ambiente: las operaciones `template*` no se ejecutan al navegar por Catálogo o Laboratorio ni desde orígenes/perfiles no autorizados.
- **Contexto permanente y listado paginado desde servidor (`templateList`)**:
  - Franja permanente de contexto (`Contrato de prueba · Configuración local · Testing · Comercial y automatización deshabilitados`).
  - Cabecera de bandeja con indicador de head global (`v{head}`, o `—` cuando la consulta falla) y botón `+ Nueva plantilla` (deshabilitado cuando la bandeja está cargando o en estado de error).
  - Banner de selección activa efectiva (`Plantilla activa efectiva`), que resuelve vía `templateDetail` la plantilla activa aun cuando se encuentre fuera de la página visible, o muestra explícitamente `Ninguna plantilla activa` cuando `current === null`.
  - Bandeja compacta en tabla (`md:` en adelante) y tarjetas responsivas en móvil (`< 768px`) con nombre, versión individual (`v{version}`), actor, fecha en `America/Mexico_City`, estado efectivo (`Activa` / `Inactiva`), botón `Ver plantilla` y paginación de servidor (`10`, `20`, `50` filas).
- **Detalle de plantilla, historial inmutable y vista previa persistida (`templateDetail`, `templatePreview`, `catalogPage`)**:
  - Panel de detalle con identificador de serie, revisión UUID vigente, head global, texto registrado, contador de puntos de código respecto al límite interno configurado (aclarando que no representa un tope comercial universal de Mercado Libre) y accesos a `Editar versión` y `Activar` / `Desactivar`.
  - **Previsualización persistida** sobre la revisión guardada seleccionada: buscador y selector paginado de catálogo (`catalogPage`) para armar de `1` a `20` líneas con cantidades enteras positivas, limpieza automática del resultado previo ante cualquier cambio de línea/cantidad o revisión, y despliegue explícito de advertencias (`standard`, `unknown`, `ambiguous`) y errores (`no_engraving`, `invalid_or_too_long`) sin truncar mensajes.
  - **Historial de versiones inmutable**: muestra todas las revisiones de la serie sin permitir edición directa de históricos y ofrece `Copiar texto a nueva revisión` preparando una nueva revisión sobre el head vigente.
- **Editor y gestión de vigencia con control optimista de concurrencia (`templateCreate`, `templateRevise`, `templateActivate`, `templateDeactivate`)**:
  - Drawers laterales accesibles (`z-50`, cierre por botón/`Escape`, bloqueo de doble clic) adaptados por encima de la barra móvil inferior.
  - Botón `Insertar {productos}` sin duplicar el marcador y validación estricta en cliente antes de enviar (nombre `1–100` caracteres permitidos, variable única `{productos}`, texto plano `1–350` puntos de código sin HTML/llaves extra/saltos de línea ni exceder el límite interno sin truncamiento, motivo obligatorio `1–100` caracteres y presupuesto UTF-8 `<= 4096` bytes).
  - Advertencia explícita antes de guardar de que crear o revisar deja la nueva revisión inactiva (y que editar la plantilla actualmente activa desactiva la selección efectiva hasta volver a activarla), así como del impacto potencial en borradores (`affected`). Tras cada escritura exitosa se muestra el valor `affected` devuelto por el servidor aclarando que refiere a borradores vigentes alcanzados por invalidación y no a cancelación de envíos reales.
  - **Manejo real de conflictos HTTP `409`**: envía siempre `expected` igual al head global vigente (nunca `version` individual de fila), preserva intacto el borrador/motivo local en conflicto, recarga lista/detalle desde el servidor sin reintentos automáticos y solicita confirmación explícita (`Confirmar sobre head v{head}`) o descarte deliberado.
  - **Manejo de errores `401`, `403`, `503`, `404`, `413` y estados inciertos**: limpia filas y detalle en bloqueos `401`/`403` o indisponibilidad `503` mostrando recuperación apropiada (`Volver al login` / `Reintentar consulta`) y en errores de escritura `503`/red ofrece comprobación manual del estado en servidor antes de reintentar.

## 2. Archivos modificados y creados

### Código productivo y pruebas en `apps/web/`
- `apps/web/lib/catalog-contract.ts` (modificado): ampliación de `CatalogSourceTab` (`'contract' | 'templates' | 'lab'`), parsing/routing seguro de `?fuente=contrato&vista=plantillas` manteniendo compatibilidad `v04`/`v11`, y exportación de helpers compartidos (`CATALOG_UUID_PATTERN`, `POSITIVE_INT_STR_PATTERN`, `CATALOG_MAX_BODY_BYTES`, `isContractObjectRecord`, `hasValidContractSecurityFlags`, `classifyCatalogHttpError`, `postCatalogCommand`).
- `apps/web/lib/template-contract.ts` (creado): constantes del contrato (`LocalTemplate`, `LocalTemplates`, `LocalPreview`), validación estricta de nombre, techo interno (`1–350`), cuerpo con marcador único `{productos}`, verificación UTF-8 (`<= 4096` bytes), constructores de comandos (`buildTemplateListCommand`, `buildTemplateDetailCommand`, `buildTemplateCreateCommand`, `buildTemplateReviseCommand`, `buildTemplateToggleCommand`, `buildTemplatePreviewCommand`), decodificadores con validación de banderas de seguridad (`source==='contract'`, `commercial===false`, `automationAllowed===false`) y formateadores de acciones, advertencias y errores.
- `apps/web/lib/template-contract.test.ts` (creado): 5 casos de prueba unitarios sobre enrutamiento de pestañas, validaciones de texto/`{productos}`, límites de comandos (`ceiling > 350`, `head < 0`, `lines > 20`, cantidad `0`), rechazo de banderas de seguridad inválidas y clasificación HTTP (`400`/`401`/`403`/`404`/`409`/`413`/`503`) más bloqueo de solicitudes `> 4096` bytes sin llamadas de red.
- `apps/web/components/ContractTemplatesView.tsx` (creado): interfaz completa del módulo de plantillas (listado, banner activo con resolución fuera de página, tabla escritorio / tarjetas móviles, detalle, historial inmutable, previsualización persistida con selector `catalogPage`, drawers de creación/revisión y activación/desactivación, manejo de `409`, `401`/`403`/`503`).
- `apps/web/components/ProductsHubClient.tsx` (modificado): integración de la tercera pestaña `Plantillas de mensajes`, navegación por teclado `ArrowLeft`/`ArrowRight`/`Home`/`End`, sincronización segura de URL y control compartido `Actualizar consulta`.

### Documentación de entrega UI/UX
- `docs/ui-reference/README.md` (modificado): incorporación de `v12-plantillas-mensajes` al índice de versiones.
- `docs/ui-reference/v12-plantillas-mensajes/entrega-frontend/resumen.md` (creado): este informe de entrega.
- `docs/ui-reference/v12-plantillas-mensajes/entrega-frontend/capturas/` (creado): 25 capturas reales en escritorio, portátil, tableta, móvil, tema oscuro, estados vacío/excepciones, flujos de creación/edición/activación/previsualización, conflicto real `409`, no regresión y errores reales `403`/`503`/`401`.

## 3. Validaciones ejecutadas y resultados

### Compilación, análisis estático y regresión en `lumareg102` (tras última edición productiva)
- `./scripts/frontend-testing.ps1 build` (`lumaui102:test`) y `./scripts/frontend-testing.ps1 build -Regression` (`lumareg102:test`): exit `0` (incluye `next build` de Next.js 16.4.6 sobre `apps/web` y paquetes del monorepo).
- `./scripts/frontend-testing.ps1 test -Regression`: exit `0`:
  - `pnpm typecheck`: aprobado en los proyectos configurados del workspace.
  - `pnpm lint`: aprobado sin errores.
  - `pnpm exec vitest run --no-file-parallelism`: **32 archivos de prueba aprobados / 558 pruebas aprobadas / 0 fallos** (conserva las 553 pruebas previas + 5 pruebas nuevas en `apps/web/lib/template-contract.test.ts`).
- `./scripts/frontend-testing.ps1 scenarios -Regression`: **`79 / 79` escenarios históricos aprobados** (`PASS`).

### Verificación end-to-end real en navegador Chromium y BFF (`lumaui102`, sin interceptar respuestas HTTP)
- **Perfil `normal` (`normal_suite`, tras última edición productiva y rebuild)**:
  - Autenticación real contra `/login` con usuario de testing privado; recarga directa de `/productos?fuente=contrato&vista=plantillas`, cambio por teclado entre pestañas, ausencia de polling automático en espera pasiva y cero errores de consola/página no capturados (`pageerrors=0`).
  - Historial inmutable con >= 3 revisiones en `Nombres` y preparación de copia a nueva revisión (`Copiar texto a nueva revisión`).
  - Validaciones cliente sin red (cuerpo sin `{productos}`, botón `Insertar {productos}` sin duplicación, llaves extra `{extra}`, HTML `<b>`, exceso sobre techo interno sin truncar el texto conservado).
  - Flujo completo de escritura persistida: `templateCreate` inactivo verificando `affected >= 0` y preservación de `Grabado general` como activa; `templateRevise` sobre inactiva; `templateActivate` sustituyendo a `Grabado general`; `templateRevise` sobre activa advirtiendo y desactivando la selección vigente (`current: null`); `templateDeactivate` explícito.
  - Previsualización persistida (`templatePreview` + `catalogPage`): compra mixta (`MLM101`, `MLM103`, `MLM104`, `MLM109` estándar con advertencia `standard`), limpieza del resultado al editar cantidad, línea únicamente estándar (`no_engraving`) y plantilla con límite corto `35` excedido (`invalid_or_too_long`) sin truncamiento.
  - Paginación de servidor con `size=10` sobre 11 series (`11–11 de 11` en página 2) y resolución automática en banner superior de `Grabado general` aunque se encuentre fuera de la página visible.
  - **Conflicto HTTP `409` concurrente real** entre dos contextos de navegador operando sobre **series distintas** para comprobar el `head` global compartido (`REAL CONCURRENT 409 CROSS-SERIES HEAD CONFLICT PASS`), preservando íntegro el borrador del operador rezagado, recargando desde servidor sin reintento automático y confirmando manualmente sobre el nuevo `head`.
  - **Responsividad y temas** comprobados sin desbordamiento horizontal (`scrollWidth <= innerWidth`) en `1920x1080`, `1366x768`, `820x1024`, `390x844` (incluyendo altura táctil `>= 44px` y drawer `z-50` sobre barra móvil) y `320x640`, además de tema claro y oscuro en escritorio y móvil.
  - **Aislamiento de rutas, host y no regresión**: navegación por teclado hacia `v11` (`Catálogo de contrato`) y `v04` (`Reglas del laboratorio` `/api/lab/listing-rules` 200) sin llamadas `template*`; comprobación de `/`, `/pedidos` (`54` órdenes), `/integracion/mercadolibre?vista=monitoreo` y `/laboratorio`; petición SSR y `POST templateList` con cabecera `Host: localhost:3000` bloqueados (`HTML` SSR sin `Plantillas de mensajes` y HTTP `403`).
  - **Incidencias reales de infraestructura y sesión**: corte real vía `./scripts/frontend-testing.ps1 cut` al guardar -> HTTP `403`, cierre de drawer y limpieza de filas + recuperación `200` tras `resume`; paro real del contenedor `lumaui102-api-1` -> HTTP `503` limpiando filas y detalle + recuperación `200` tras `docker start` healthy; cierre de sesión real vía `/api/auth/logout` con cookie previa -> HTTP `401` (`Sesión administrativa expirada`).
  - **Verificación de base de datos y WireMock (`normal_suite`)**: antes vs. después: `decisionTemplate: 95 -> 109` (+14 revisiones), `decisionRecordInvalidated: 80 -> 90` (+10 borradores invalidados al modificar/activar plantillas), mientras permanecieron sin cambios `decisionRecordTotal: 90`, `catalogEvaluation: 90`, `sendIntent: 36`, `sendKey: 108`, `sendAudit: 171`, `sendStates: UNCERTAIN 9 / PREPARED 9 / REJECTED 9 / CONFIRMED 9` y `WIREMOCK=0` (cero llamadas externas/transmisiones).
  - **Restauración y chequeo final**: restablecimiento limpio al perfil `normal` y aprobación de `./scripts/frontend-testing.ps1 check -Data normal` (`Chromium BFF SQL OK normal 54`).
- **Perfiles `empty` y `exceptions`**:
  - Comprobados end-to-end contra `lumaui102` (`EMPTY TEMPLATES SUITE PASS total=0` verificando `Ninguna plantilla activa` y `Sin plantillas registradas`; `EXCEPTIONS TEMPLATES SUITE PASS total=5 head=9`). Nota: las capturas específicas `07b` y `07c` también fueron verificadas tras el rebuild final (`lumaui102`).
- **Cobertura exclusiva en pruebas unitarias (sin provocar artificialmente el error en BFF)**: respuestas HTTP `404` y `413` clasificadas en `apps/web/lib/template-contract.test.ts`, junto con el rechazo en cliente de payloads `> 4096` bytes UTF-8 sin emitir solicitud `fetch`.

## 4. Galería de capturas de evidencia (`./capturas/`)

- Escritorio `1920x1080` normal: ![Escritorio normal](./capturas/01-escritorio-normal-1920x1080.png) y vista completa ![Escritorio completo](./capturas/01b-escritorio-normal-completo-1920x1080.png)
- Portátil `1366x768`: ![Portátil 1366x768](./capturas/02-portatil-1366x768.png)
- Tableta `820x1024`: ![Tableta 820x1024](./capturas/03-tableta-820x1024.png)
- Móvil `390x844`, `320x640` y drawer `z-50`: ![Móvil 390x844](./capturas/04-movil-390x844.png), ![Móvil 320x640](./capturas/04b-movil-320x640.png) y ![Drawer editor móvil](./capturas/04c-movil-editor-drawer-390x844.png)
- Tema oscuro en escritorio y móvil: ![Tema oscuro escritorio](./capturas/05-oscuro-escritorio-1920x1080.png) y ![Tema oscuro móvil](./capturas/05b-oscuro-movil-390x844.png)
- Paginación con plantilla activa fuera de página: ![Paginación fuera de página](./capturas/06a-paginacion-fuera-de-pagina-1920x1080.png)
- Perfiles `empty` y `exceptions`: ![Perfil vacío](./capturas/07b-perfil-vacio-1920x1080.png) y ![Perfil excepciones](./capturas/07c-exceptions-1920x1080.png)
- Ciclo de vida (creación inactiva, sustitución activa, edición sobre activa que desactiva y desactivación explícita): ![Creación inactiva](./capturas/08a-creacion-inactiva-1920x1080.png), ![Activación sustituta](./capturas/08b-activacion-sustitucion-1920x1080.png), ![Edición de activa desactiva](./capturas/08c-edicion-activa-desactiva-1920x1080.png) y ![Desactivación e historial](./capturas/08d-desactivacion-y-historial-1920x1080.png)
- Previsualización persistida (mixta con `standard`, `no_engraving`, `invalid_or_too_long`) y conflicto `409` real: ![Previsualización mixta](./capturas/09a-previsualizacion-mixta-1920x1080.png), ![Sin grabado](./capturas/09b-preview-no-engraving-1920x1080.png), ![Excede límite](./capturas/09c-preview-too-long-1920x1080.png) y ![Conflicto 409 real](./capturas/09d-conflicto-409-real-1920x1080.png)
- No regresión sobre `v11` / `v04`: ![Regresión Catálogo v11](./capturas/10a-regresion-v11-y-v04-1920x1080.png)
- Corte `403`, paro `503`, recuperación `200` y sesión expirada `401`: ![Corte 403](./capturas/11a-corte-403-real-1920x1080.png), ![Error 503](./capturas/11b-error-503-real-1920x1080.png), ![Recuperación 200](./capturas/11c-recuperacion-200-1920x1080.png) y ![Sesión expirada 401](./capturas/11d-error-401-real-1920x1080.png)

## 5. Diferencias respecto a la referencia visual

- **Datos y operaciones reales de contrato**: no se reutilizan los registros de ejemplo ni filtros/búsqueda/categorías ficticias de la maqueta HTML; únicamente se exponen los controles efectivamente soportados por `templateList`, `templateDetail`, `templateCreate`, `templateRevise`, `templateActivate`, `templateDeactivate`, `templatePreview` y `catalogPage` (paginación de servidor y selector de catálogo autorizado).
- **Previsualización únicamente de revisiones persistidas**: `referencia.html` ilustra un simulador local reactivo sobre texto sin guardar; la implementación productiva exige guardar una revisión persistida antes de invocar `templatePreview`, limpia resultados previos ante cambios de líneas o versión y delega la composición íntegra al servidor.
- **Integración con `v11` y `v04` dentro de `/productos`**: conserva las tres pestañas en la navegación secundaria (`Catálogo de contrato`, `Plantillas de mensajes`, `Reglas del laboratorio`) en lugar de modificar `AppShell`.

## 6. Problemas detectados y resueltos durante la verificación

- Se detectó un recorte horizontal leve (~8px) en el botón `Ver plantilla` de la bandeja al visualizarse a `1366x768` (`02-portatil-1366x768.png`); se reequilibraron los anchos de `<colgroup>` (`38% / 12% / 22% / 28%`) y márgenes de celda/botón eliminando todo recorte.
- Al recibir `503` durante una recarga del listado, el panel derecho conservaba el detalle de la plantilla cargada anteriormente y la cabecera mostraba `Head global: v0`; se limpió el detalle obsoleto en error de listado, se deshabilitó `+ Nueva plantilla` y se mostró `Head global: —` y `Detalle no disponible` hasta recuperar mediante `Reintentar consulta`.
- Se corrigió una aserción de la prueba automatizada sobre el mensaje cliente cuando el texto supera el techo interno elegible (`sin truncar`) y el desplazamiento del contenedor en la captura `09c`.

## 7. Limitaciones

- La ejecución de herramientas en host utiliza Windows PowerShell 5.1 sin `node_modules` locales, por lo que `pwsh.exe` (PowerShell 7) y los contenedores Docker privados (`lumaui102` y `lumareg102`) ejecutaron compilación, lint, pruebas y recorridos de navegador.
- En el contenedor de navegador Linux (`/usr/bin/chromium` de `lumaui102-browser:test`) la tipografía de sistema se renderiza con `Liberation Mono` y Microsoft Edge no está disponible dentro de la red privada Docker.
- En el ancho extremo `320x640`, la barra inferior compartida de `AppShell.tsx` recorta la etiqueta `Integrac...`; no se modificó `AppShell.tsx` para respetar la restricción estricta de no alterar el marco global.

## 8. Recomendaciones para futuras iteraciones

- Al implementar **UI v13 / v14** (bandeja de decisiones / borradores de mensajería), reutilizar la visualización explícita de `affected` y las garantías de invalidación sin automatización directa incorporadas en `ContractTemplatesView.tsx` y `template-contract.ts`.
- En una futura mejora transversal de `AppShell`, ajustar el padding o abreviación de ítems en barras móviles `< 360px` para eliminar el truncado de `Integrac...`.

## 9. Pendientes de backend

- No se modificaron backend, BFF, esquemas Prisma ni migraciones (`14` migraciones preservadas).
- Si en iteraciones futuras se requiere búsqueda/filtrado por texto o estado en `templateList`, múltiples ámbitos o plantillas más allá de grabación única (`Grabado general`), variables adicionales a `{productos}` o previsualización previa al guardado sin persistir revisión, requerirá extensión explícita de `@lumaes/contracts` y `apps/api`.
