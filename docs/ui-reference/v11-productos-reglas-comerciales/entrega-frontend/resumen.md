# Entrega Frontend `v11-productos-reglas-comerciales` — Productos y personalización: Catálogo comercial

## 1. Cambios implementados

Se adaptó la ruta `/productos` ([`apps/web/app/productos/page.tsx`](../../../../apps/web/app/productos/page.tsx)) para incorporar el **Catálogo de contrato** como vista predeterminada dentro del perfil privado de testing autorizado (`?fuente=contrato`) manteniendo íntegramente las **Reglas del laboratorio** (`v04`, `?fuente=laboratorio` y única vista activa fuera del perfil autorizado), sin agregar nuevas pestañas en la barra lateral ni en la barra móvil de `AppShell.tsx`:

1. **Separación de fuentes (`ProductsHubClient`):**
   - Control de pestañas accesible (`role="tablist"`, navegación con flechas `ArrowLeft`/`ArrowRight`, `Home` y `End`) entre `Catálogo de contrato` y `Reglas del laboratorio`.
   - Fuera del perfil privado o en orígenes no autorizados, `/productos` renderiza únicamente la experiencia histórica `v04` sin exponer la pestaña comercial ni disparar llamadas a `/api/admin/catalog`.
   - Preservación de enlaces profundos históricos de `v04` (`?q=`, `?personalization=`, `?guide=`, `?selected=`) abriendo directamente en `Reglas del laboratorio`.
   - Carga diferida de `/api/lab/listing-rules` únicamente al cambiar a `Reglas del laboratorio` y cero peticiones a `/api/admin/catalog` mientras esa pestaña está activa.

2. **Bandeja del Catálogo de contrato (`ContractCatalogView`):**
   - Encabezado con chip `Testing · comercial deshabilitado`, botón `Actualizar consulta` (`POST /api/admin/catalog` `op: 'catalogPage'`) y franja permanente de contexto: **Contrato de prueba**, **Configuración local**, `Testing`, `Comercial y automatización deshabilitados` y `Sin conexión ni cambios en Mercado Libre` (evitando rotular la vista entera como *Solo lectura*).
   - Búsqueda y filtros combinados resueltos por el servidor (`search` con debounce de `260 ms` y envío directo, `classification`, `configuration`, ordenamiento `item`/`sku`/`name` ascendente/descendente, botón `Limpiar` y diálogo modal accesible `Cómo se clasifican`).
   - Indicadores de alcance estrictamente acotados a la página y total filtrado devuelto por el servidor (`X filas · inicio–fin de total`, además de desconocidas/ambiguas de la página actual, sin calcular totales globales desde una página parcial).
   - Paginación controlada por servidor (`10`, `20` o `50` filas por página; controles `← Anterior` / `Siguiente →`), tabla compacta en escritorio (`>= 1024 px`) y tarjetas apiladas en tableta/móvil (`< 1024 px`, objetivos táctiles `>= 44 px`).
   - Clasificaciones diferenciadas explícitamente (`Con grabado`, `Estándar`, `Desconocida`, `Ambigua`) sin degradar estados desconocidos ni ambiguos a `Estándar`, junto con estados de configuración (`Activa`, `Heredada`, `Inactiva`, `Conflicto`, `Sin configurar`).

3. **Panel lateral de detalle, previsualización persistida y versionado (`preview` / `revise`):**
   - Muestra resolución vigente, distinción explícita entre regla propia y heredada de la publicación base, candidatas evaluadas en conflicto y aclaración expresa de que una regla `Con grabado` nunca autoriza envíos ni mensajes.
   - Bloque de **Vista previa de clasificación** (`op: 'preview'`) sobre la regla persistida vigente (validación local previa de publicación/variante/cantidad antes de consultar, sin simular cambios sin guardar ni persistir evaluaciones).
   - Formulario de configuración y **revisión versionada** (`op: 'revise'`) con motivo obligatorio (regla de caracteres `^[\p{L}\d .,_-]{1,120}$/u`), selector explícito `Slot 1` / `Slot 2` únicamente cuando el contrato reporta conflicto multi-slot (impidiendo crear una segunda serie desde cero), soporte de desactivación sin herencia accidental, control `unknownVariants` restringido a filas base y limpieza de campos de grabado cuando se elige `Estándar`.
   - Referencia de plantilla (`template`) solo como campo de texto acotado del contrato, manteniendo fuera de alcance el editor/alta/activación de plantillas (`UI v12`) y previsualizaciones o envíos de mensajería.
   - Uso de identificadores UUIDv4 idempotentes estables por intención de guardado (`generateCatalogRequestUuid` con `crypto.getRandomValues` cuando `crypto.randomUUID` no está disponible en HTTP local), manejo de conflicto concurrente HTTP `409` preservando íntegramente el borrador del operador, recargando la versión vigente y solicitando revisión manual sin reintentar automáticamente.
   - Retención segura de contexto e historial cuando una revisión recién guardada saca a la fila de los filtros vigentes (`hiddenByFilter`), con botón `Limpiar filtros para verla`, y apilamiento `z-50` del panel lateral para cubrir correctamente la navegación inferior fija en móviles.
   - Bloqueo completo con limpieza de tabla/panel en `401` (`Sesión administrativa expirada`), `403` (corte/origen no autorizado) e indisponibilidad `503` con reintento manual.

## 2. Componentes implementados

| Componente / Módulo | Ubicación | Propósito |
| --- | --- | --- |
| `catalog-contract.ts` | [`apps/web/lib/catalog-contract.ts`](../../../../apps/web/lib/catalog-contract.ts) | Cliente, constructores (`catalogPage`, `preview`, `revise`), validadores, límite UTF-8 `4096 B`, UUIDv4 idempotente y decodificadores sobre `@lumaes/contracts` |
| `catalog-contract.test.ts` | [`apps/web/lib/catalog-contract.test.ts`](../../../../apps/web/lib/catalog-contract.test.ts) | Pruebas unitarias de parámetros, decodificación tolerante, `expected`/slots, preview, HTTP errors, límite `413` y generación UUIDv4 |
| `ContractCatalogView` | [`apps/web/components/ContractCatalogView.tsx`](../../../../apps/web/components/ContractCatalogView.tsx) | Bandeja comercial, filtros/paginación server-side, tarjetas móviles, modal explicativo y panel lateral accesible |
| `ProductsHubClient` | [`apps/web/components/ProductsHubClient.tsx`](../../../../apps/web/components/ProductsHubClient.tsx) | Selector accesible `tablist`/`tabpanel` entre `Catálogo de contrato` y `Reglas del laboratorio` |
| `ProductsWorkspace` (`embedded`) | [`apps/web/components/ProductsWorkspace.tsx`](../../../../apps/web/components/ProductsWorkspace.tsx) | Reutilización íntegra de `v04` dentro de la pestaña de Laboratorio evitando encabezado duplicado y preservando `?fuente=laboratorio` |
| `/productos` (`page.tsx`) | [`apps/web/app/productos/page.tsx`](../../../../apps/web/app/productos/page.tsx) | Resolución SSR de autorización por perfil/origen (`isContractSalesAuthorizedServer`) y carga inicial condicional de `v04` |

## 3. Archivos modificados y creados

### Producción y pruebas (`apps/web/` únicamente)
- Creado: `apps/web/lib/catalog-contract.ts`
- Creado: `apps/web/lib/catalog-contract.test.ts`
- Creado: `apps/web/components/ContractCatalogView.tsx`
- Creado: `apps/web/components/ProductsHubClient.tsx`
- Modificado: `apps/web/components/ProductsWorkspace.tsx`
- Modificado: `apps/web/app/productos/page.tsx`

### Documentación y evidencias UI/UX
- Actualizado: `docs/ui-reference/README.md`
- Creado: `docs/ui-reference/v11-productos-reglas-comerciales/entrega-frontend/resumen.md`
- Creado: `docs/ui-reference/v11-productos-reglas-comerciales/entrega-frontend/capturas/` (26 capturas reales)
- Creado: `docs/ui-reference/intercambio/v11-productos-reglas-comerciales-entrega.zip`

*(No se modificaron `apps/api/`, el BFF `/api/admin/catalog`, `packages/contracts/`, `packages/database/`, las `14` migraciones Prisma, Redis, Workers, Dockerfiles, scripts de infraestructura ni rutas ajenas a `/productos`. Se conservaron intactos todos los cambios locales previos de `F11.5`.)*

## 4. Contratos utilizados

- **Endpoint BFF único en UI:** `POST /api/admin/catalog` (`credentials: 'same-origin'`, `cache: 'no-store'`, verificando estado HTTP previo y cuerpo JSON <= `4096 B` en escrituras).
- **Operaciones consumidas:** `catalogPage`, `preview`, `revise` (excluyendo expresamente `evaluate`, `decide` e `install`).
- **Tipos compartidos reutilizados (`@lumaes/contracts`):** `CatalogClass`, `LocalCatalogCommand`, `LocalProducts`, `LocalResolution`, `LocalRule`, `RuleStatus`.
- **Invariantes comprobadas tras decodificar:** `source === 'contract'`, `commercial === false`, `automationAllowed === false` y `environment === 'testing'` cuando el servidor incluye el campo.

## 5. Validaciones ejecutadas y resultados efectivos

### A. Compilación, tipos, lint y pruebas automatizadas (`lumaui102` y `lumareg102`)
- **`pnpm build` (Next.js `16.4.6` Turbopack y paquetes workspace en `lumaui102:test` y `lumareg102:test` tras el último cambio):** Exit `0`.
- **`pnpm typecheck` (`7` proyectos workspace) y `pnpm lint` (`eslint apps packages tests`):** Exit `0`.
- **Pruebas unitarias focalizadas (`apps/web/lib/catalog-contract.test.ts` + `product-rules.test.ts` + `catalog-bff.test.ts` + `contract-dashboard.test.ts` + `contract-sales.test.ts` + `integration-monitor.test.ts`):** `6` archivos / `38` pruebas aprobadas (`5` nuevas pruebas unitarias en `catalog-contract.test.ts`).
- **Regresión completa en `lumareg102` (`./scripts/frontend-testing.ps1 test -Regression` tras la edición final):** **`31` archivos de prueba / `553` pruebas aprobadas** (`548` previas + `5` nuevas de `v11`), `0` omitidas/fallidas, conservando las **`14` migraciones Prisma** intactas.
- **Escenarios históricos (`./scripts/frontend-testing.ps1 scenarios -Regression` tras la edición final):** **`79` / `79` escenarios `PASS`**.

### B. Verificación extremo a extremo real en `lumaui102` (sin interceptación ni datos mockeados)

Ejecutada mediante Chromium aislado (`lumaui102-browser:test`) contra `http://web:3000`, BFF real, PostgreSQL `14` migraciones, Redis y WireMock sobre la compilación final:

| Caso / Perfil | Aserciones y hallazgos reales observados | Captura asociada |
| --- | --- | --- |
| **Perfil `normal` (`1920x1080` y completa)** | Pestaña `Catálogo de contrato` activa por defecto; `19` filas totales (`1–10 de 19` en página 1 de 2); franja de contrato local visible; `0` auto-polling en reposo y `0` errores de página | [`01-escritorio-normal-1920x1080.png`](./capturas/01-escritorio-normal-1920x1080.png) / [`01b-escritorio-normal-completo-1920x1080.png`](./capturas/01b-escritorio-normal-completo-1920x1080.png) |
| **Perfil `empty`** | `total=0`, estado vacío `"Sin productos en catálogo"`, conteo `0 filas · 0–0 de 0` | [`07b-perfil-vacio-1920x1080.png`](./capturas/07b-perfil-vacio-1920x1080.png) |
| **Perfil `exceptions`** | `19` filas visibles con `size=20`; estados `Conflicto` / `Ambigua` (`MLM106`), `Sin configurar` (`MLM105`), `Inactiva` (`MLM107`) y `Heredada` (`MLM101`) | [`07c-exceptions-1920x1080.png`](./capturas/07c-exceptions-1920x1080.png) / [`07c-exceptions-completo-1920x1080.png`](./capturas/07c-exceptions-completo-1920x1080.png) |
| **Búsqueda, filtros y paginación** | Búsqueda `BAMBU-1` devuelve `MLM101` y `MLM109`; búsqueda sin coincidencias muestra acción `Limpiar filtros`; filtros `unknown` / `standard` / `engraving`, orden `sku:desc`/`item:asc` y página 2 (`11–19 de 19`) verificados | [`06a-filtros-paginacion-1920x1080.png`](./capturas/06a-filtros-paginacion-1920x1080.png) / [`06b-pagina-2-1920x1080.png`](./capturas/06b-pagina-2-1920x1080.png) |
| **Regla heredada y previsualización (`preview`)** | `MLM101` variante heredada muestra `Heredada de publicación base` y `Sin revisión propia`; cantidad `0` bloqueada localmente sin red; `preview` con variante conocida, `engraving` y variante desconocida `99` (`unknown_variant`) validados | [`08a-heredada-drawer-1920x1080.png`](./capturas/08a-heredada-drawer-1920x1080.png) / [`08b-previsualizacion-drawer-1920x1080.png`](./capturas/08b-previsualizacion-drawer-1920x1080.png) |
| **Edición versionada y desactivación (`MLM105`)** | Alta inicial `v1`, revisión `v2` (historial `v2` + `v1`) y desactivación `v3` bajo filtro `Activa` mostrando aviso `hiddenByFilter`, historial conservado y botón `Limpiar filtros para verla` -> fila `Inactiva` | [`08c-edicion-v1-y-v2-1920x1080.png`](./capturas/08c-edicion-v1-y-v2-1920x1080.png) / [`08d-desactivacion-filtro-1920x1080.png`](./capturas/08d-desactivacion-filtro-1920x1080.png) |
| **Conflicto multi-slot (`MLM106`) y `409` real concurrente (`MLM104`)** | Selector `Slot 1` / `Slot 2` en `MLM106`; edición simultánea en dos contextos reales sobre `MLM104` produce HTTP `409` sin reintento automático, conserva el borrador local intacto (`Propuesta local operador A`), recarga `v3` y habilita `Cargar versión vigente` | [`09-conflicto-slots-1920x1080.png`](./capturas/09-conflicto-slots-1920x1080.png) / [`09b-conflicto-409-real-1920x1080.png`](./capturas/09b-conflicto-409-real-1920x1080.png) |
| **Efecto aislado en base de datos y WireMock** | Conteos antes vs después de las escrituras: `catalogRule` pasó de `65` a `69` (`+4` revisiones), mientras `catalogEvaluation` (`50`), `decisionRecord` (`50`), `decisionEvidence` (`35`), `sendIntent` (`20`), `sendAudit` (`95`) y `WIREMOCK` (`0`) permanecieron sin cambios (`+0`) | `—` |
| **Responsividad y tema oscuro** | Sin desbordamiento horizontal en `1920x1080`, `1366x768`, `820x1024`, `390x844` (controles >= `44 px` y drawer móvil `z-50` completo) ni `320x640`; tema oscuro validado en escritorio y móvil | [`02-portatil-1366x768.png`](./capturas/02-portatil-1366x768.png), [`03-tableta-820x1024.png`](./capturas/03-tableta-820x1024.png), [`04-movil-390x844.png`](./capturas/04-movil-390x844.png), [`04b-movil-320x640.png`](./capturas/04b-movil-320x640.png), [`04c-movil-drawer-390x844.png`](./capturas/04c-movil-drawer-390x844.png), [`05-oscuro-escritorio-1920x1080.png`](./capturas/05-oscuro-escritorio-1920x1080.png), [`05b-oscuro-movil-390x844.png`](./capturas/05b-oscuro-movil-390x844.png) |
| **Laboratorio `v04`, aislamiento de host y no regresión** | Cambio por teclado (`ArrowRight`/`Home`) a `Reglas del laboratorio` con `0` llamadas a `/api/admin/catalog`; verificación de `/`, `/pedidos`, `/pedidos/contrato/9007199254740993123`, `/integracion/mercadolibre?vista=monitoreo` y `/laboratorio`; con `Host: localhost:3000`, SSR omite `Catálogo de contrato` y `POST /api/admin/catalog` responde `403` | [`10-no-regresion-v04-laboratorio-1920x1080.png`](./capturas/10-no-regresion-v04-laboratorio-1920x1080.png), [`10b-no-regresion-otras-rutas-1920x1080.png`](./capturas/10b-no-regresion-otras-rutas-1920x1080.png) |
| **Corte real (`403`), caída real API (`503`), recuperación (`200`), cierre `401` y `check`** | `cut` con panel abierto dispara `403` en `preview` -> cierra drawer y limpia tabla; `resume` -> recupera `200`; paro de `lumaui102-api-1` -> `503` limpia filas -> reinicio recupera `200`; `POST /api/auth/logout` -> `401` limpia filas; `./scripts/frontend-testing.ps1 check -Data normal` cerró con `Chromium BFF SQL OK normal 54` | [`11a-corte-403-real-1920x1080.png`](./capturas/11a-corte-403-real-1920x1080.png), [`11b-error-503-real-1920x1080.png`](./capturas/11b-error-503-real-1920x1080.png), [`11c-recuperacion-200-1920x1080.png`](./capturas/11c-recuperacion-200-1920x1080.png), [`11d-error-401-real-1920x1080.png`](./capturas/11d-error-401-real-1920x1080.png) |

## 6. Diferencias respecto a la referencia visual (`referencia.html` / `referencia.png`)

1. Se excluyeron por completo los botones demostrativos, métricas simuladas globales y datos estáticos del prototipo HTML, conectando cada fila, conteo e historial exclusivamente a `POST /api/admin/catalog`.
2. Se integraron las dos pestañas reales dentro de `/productos` reutilizando `ProductsWorkspace` (`v04`) bajo demanda en lugar de duplicar el módulo histórico.
3. En el panel lateral se mantuvieron separados de forma explícita la previsualización sobre la regla persistida (`preview`), el versionado idempotente (`revise`), la resolución de conflicto por `slot` existente (`Slot 1`/`Slot 2`) y el historial devuelto en el alcance de página.
4. No se añadió creación, edición ni activación de plantillas dentro del panel lateral, dejando el campo opcional de referencia admitido por el contrato y reservando el editor para `UI v12`.

## 7. Limitaciones y pruebas cubiertas únicamente en unitario

- **PowerShell 7 y Chromium aislado vs Edge:** Las automatizaciones se invocaron mediante `pwsh.exe` disponible en el sistema y el navegador utilizado para E2E fue el contenedor aislado `lumaui102-browser:test` (Chromium en Debian con tipografía `Liberation Mono` ya documentada en `v08`–`v10`) sin alterar los scripts ni Edge de Windows.
- **Pruebas unitarias vs E2E:** La validación de respuestas malformadas (`commercial: true`), rechazo local previo a la red al superar `4096` bytes (`payload_too_large` / `413`), errores HTTP `400`/`404` y fallback UUIDv4 sin `crypto.randomUUID` quedó validada por pruebas unitarias en `apps/web/lib/catalog-contract.test.ts` (la prueba de UUIDv4 en contexto HTTP no seguro quedó además corroborada de forma real al ejecutar múltiples revisiones sobre `http://web:3000`).
- **Barrera en menú inferior en `320x640`:** En [`04b-movil-320x640.png`](./capturas/04b-movil-320x640.png), el contenido propio de `/productos` mantiene cero desbordamiento horizontal; únicamente la etiqueta preexistente `Integración` de `AppShell.tsx` recorta a `Integrac...` a `320 px` sin modificar el shell global.

## 8. Pendientes de backend y alcance posterior

- **Sin bloqueos funcionales para `UI v11`.** Todas las capacidades especificadas operan sobre `POST /api/admin/catalog`.
- La administración de plantillas de mensajes (`UI v12`), previsualización de borradores/decisiones y mensajería comercial permanecen fuera de alcance y no fueron iniciadas.

## 9. Estado final de los entornos Docker y paquete de entrega

- **Perfil restaurado y entornos detenidos:** Se restauró el perfil `normal`, se validó `./scripts/frontend-testing.ps1 check -Data normal` y se detuvieron por completo tanto `lumaui102` como `lumareg102` (`0` contenedores activos de ambos entornos), conservando el respaldo privado local `.local/lumaui102/backup-pre-f115.dump` intacto.
- **Archivo ZIP de entrega:** `D:\Desarrollo\LumaesManager\docs\ui-reference\intercambio\v11-productos-reglas-comerciales-entrega.zip`
