# Entrega Frontend — `v06-integracion-mercadolibre` (`/integracion/mercadolibre`)

**Especificación:** [spec.md](../entrada/spec.md)  
**Referencias visuales:** [referencia.png](../entrada/referencia.png) · [referencia.html](../entrada/referencia.html)  
**Contratos y auditoría:** [contrato-ui-v06.md](../../../auditoria/f06-custodia-renovacion-tokens/contrato-ui-v06.md) · [handoff-ui-v06.md](../../../auditoria/f06-1-checkpoint-integracion-oauth/handoff-ui-v06.md) · [resolucion-criterio-oauth.md](../../../auditoria/f06-1-checkpoint-integracion-oauth/resolucion-criterio-oauth.md)  
**Ruta implementada:** `/integracion/mercadolibre`  
**Alcance implementado:** exclusivamente `apps/web/` y la documentación/evidencias de `v06-integracion-mercadolibre`, manteniendo intactos `/`, `/pedidos`, `/pedidos/[id]`, `/productos`, `/laboratorio`, backend NestJS, contratos compartidos, PostgreSQL/Prisma, Redis, Worker, Renew, Docker, WireMock y el proveedor OAuth ficticio.

---

## 1. Cambios implementados y decisiones técnicas

### A. Guardas de servidor, enrutamiento y navegación (`AppShell.tsx`, `ml-integration-server.ts`, `proxy.ts`)
- **Reutilización estricta de guarda existente (`apps/web/lib/ml-integration-server.ts`):** `isMlIntegrationAuthorizedServer()` delega directamente en `enabled(req)` de `apps/web/lib/oauth.ts`, exigiendo en servidor `APP_ENV=testing`, `RESOURCE_ENV=testing`, `ML_MODE=disabled`, `SIM_BASE_URL=http://wiremock:8080`, `F05_ENABLED=fixture` y cabecera `host === 'web:3000'`. No amplía guardas ni habilita el módulo en `development` ni en `production`.
- **Bloqueo previo al streaming (`apps/web/proxy.ts`):** se incorporó `'/integracion/:path*'` al `matcher` de `proxy.ts`, redirigiendo `307 -> /login` sin cookie `lumaes_session`, rechazando hosts inválidos con `403` y aplicando `Cache-Control: private, no-store` igual que en el resto de rutas protegidas F04.
- **Página SSR y skeleton (`apps/web/app/integracion/mercadolibre/page.tsx` y `loading.tsx`):** `force-dynamic`, verificación F04 mediante `await requireAdmin()` y bloqueo mediante `notFound()` si `!isLabAuthorizedEnv() || !isMlIntegrationAuthorizedServer(await headers())`.
- **Navegación compartida (`apps/web/components/AppShell.tsx` + propagación en `app/page.tsx`, `app/pedidos/page.tsx`, `app/pedidos/[id]/page.tsx`, `app/productos/page.tsx`, `app/laboratorio/page.tsx`):** se añade `Integración Mercado Libre` en el grupo `SISTEMA` **antes de `Laboratorio`**, con ícono de vínculo SVG, marca activa `aria-current="page"` y etiqueta móvil corta `Integración` (con `aria-label="Integración Mercado Libre"`), visible **únicamente** cuando el perfil servidor compatible está activo. Se conservan `Cerrar sesión`, conmutador de tema `sistema / claro / oscuro` y todas las rutas existentes sin cambios funcionales.

### B. Contrato HTTP, validación estricta y presentación segura (`apps/web/lib/ml-integration.ts` y `apps/web/components/MercadoLibreIntegrationClient.tsx`)
- **Consumo exclusivo por BFF desde el navegador (same-origin, sin API interna):**
  - `GET /auth/mercadolibre/connection` (`cache: 'no-store'`, `redirect: 'error'`, `credentials: 'same-origin'`, `referrerPolicy: 'no-referrer'`), disparado al montar, al pulsar **Actualizar estado** y al recuperar foco/visibilidad o volver vía `pageshow` (incluyendo `bfcache`), nunca disparando renovación automática ni refresh de credenciales.
  - `POST /auth/mercadolibre/start` (`Content-Type: text/plain`, cuerpo literal `start`, sin query, dejando que el navegador gestione `Content-Length`).
  - `POST /auth/mercadolibre/connection` (`Content-Type: text/plain`, cabecera `x-lumaes-action: disconnect`, cuerpo `disconnect`).
- **Parsing defensivo sin `json()` incondicional:** todas las respuestas leen `response.text()` antes de validar. Errores sin cuerpo (`401`, `403`, `404`, `503`) no fallan al parsear.
- **Validación estricta de contrato y naturaleza (`parseConnectionSummaryText`):**
  - Exige exactamente `commercial === false`, `reauthorize` booleano, `status` dentro de los 9 valores del contrato (`DISCONNECTED`, `CONNECTED`, `REFRESH_REQUIRED`, `REFRESHING`, `REFRESH_UNCERTAIN`, `REAUTHORIZATION_REQUIRED`, `REVOKED`, `DISABLED`, `ERROR`) y prohibición de propiedades privadas o extras (tokens, `state`, códigos, verificadores, etc.).
  - Sin fila: acepta únicamente `DISCONNECTED` mínimo con `reauthorize: false`, mostrando `Sin registro` en ambas tarjetas sin rellenar datos ficticios.
  - Con fila: exige `provider === 'oauthfake'`, `environment === 'testing'`, `seller` entero positivo, `scope` seguro e instantes ISO 8601 UTC coherentes, diferenciando explícitamente `null` (`Sin renovación registrada`) de ausencia (`Sin registro`) y marcando fechas históricas (`DISCONNECTED` con fila, `REVOKED` o `endedAt !== null`) sin mostrar revisión futura como operación programada (`Próxima revisión: No aplica / Sin revisión programada`).
  - Ante `commercial !== false`, proveedor/ambiente incompatible, JSON malformado o estado desconocido (`AUTHORIZATION_PENDING`, etc.), pasa a `UNKNOWN` (`Respuesta no verificable`), oculta detalles obsoletos y bloquea mutaciones.
- **Avisos obligatorios permanentes y advertencias de capacidad:** la franja superior mantiene visibles **«Proveedor ficticio»**, **«Integración real deshabilitada»** y **«Sin cuenta comercial vinculada»** en **todos** los estados (incluido `CONNECTED`, `404` y errores). La tarjeta de capacidades distingue el alcance OAuth/PKCE y custodia en testing de capacidades comerciales pendientes (`notificaciones/ventas`, `facturación`) o deshabilitadas (`mensajería real`), aclara que un único `GET` no certifica salud productiva y que el permiso sintético `read` no equivale a una capacidad comercial.
- **Inicio OAuth validado en memoria (`validateOAuthStartResponseText` / `validateFixedOAuthStartUrl`):** acepta únicamente `{ "url": "..." }` sin propiedades extra, valida esquema `http:`, origen `http://oauthfake:8080`, ruta `/authorization`, ausencia de credenciales/fragmento y consulta no vacía sin modificar ni exponer parámetros en DOM, logs ni `localStorage`/`sessionStorage`; bloquea doble envío síncrono mediante `inFlightRef` y navega directamente con `window.location.assign(url)`.
- **Baja local con confirmación explícita (`<dialog>`):** foco inicial en **Cancelar**, restauración de foco a **Desvincular** al cancelar o pulsar `Escape` (con `0` envíos al backend), aviso literal requerido (y mención adicional de invalidación cuando el estado actual es `REFRESHING`), ejecución única POST seguida de confirmación GET.
- **Diagnóstico colapsado inicialmente y saneado:** muestra resultado HTTP conocido, estado conocido o `No verificable`, timestamp en `America/Mexico_City` y categoría de error filtrada mediante lista permitida de las 14 categorías conocidas de `vault.ts` (o mensaje genérico si llegara una cadena desconocida), sin JSON crudo, IDs de intentos, URLs, `state`, `verifier`, cookies ni trazas.

---

## 2. Archivos creados y modificados

Todos los cambios productivos quedaron estrictamente dentro de `apps/web/`:
- **Creados:**
  - `apps/web/lib/ml-integration.ts`
  - `apps/web/lib/ml-integration-server.ts`
  - `apps/web/lib/ml-integration.test.ts` (`12` pruebas unitarias de contrato, URLs, saneado y guardas de servidor)
  - `apps/web/components/MercadoLibreIntegrationClient.tsx`
  - `apps/web/app/integracion/mercadolibre/page.tsx`
  - `apps/web/app/integracion/mercadolibre/loading.tsx`
- **Modificados:**
  - `apps/web/components/AppShell.tsx` (`mlIntegrationEnabled`, `variant="integration"`, ícono de vínculo, enlace antes de `Laboratorio`, etiqueta móvil `Integración`)
  - `apps/web/proxy.ts` (`matcher` ampliado con `'/integracion/:path*'`)
  - `apps/web/app/page.tsx`, `apps/web/app/pedidos/page.tsx`, `apps/web/app/pedidos/[id]/page.tsx`, `apps/web/app/productos/page.tsx`, `apps/web/app/laboratorio/page.tsx` (propagación de `mlIntegrationEnabled` calculado en servidor desde `headers()` hacia `<AppShell>`)

*(Documentación de iteración actualizada: `docs/ui-reference/README.md` y `docs/ui-reference/v06-integracion-mercadolibre/entrega-frontend/`.)*

---

## 3. Validaciones ejecutadas y resultados

Todas las validaciones se ejecutaron sobre proyectos Docker aislados recién creados (`lumav06q` con overlay de custodia `compose.vault.yaml` y `lumav06s` sin overlay de custodia), sin reutilizar el entorno habitual `lumaes-manager` y sin iniciar `localhost`.

### A. Build, Typecheck, Lint, 202 pruebas Vitest y 79 escenarios WireMock (`lumav06q`)
- **`docker compose ... build api` (`lumav06q:test`):** exitoso (`7 of 8 workspace projects` + `next build` en `Done`, ruta dinámica `ƒ /integracion/mercadolibre` generada sin cambios de API ni contratos).
- **Migraciones y seed (`postgres-testing` / `lumaes_test`):** las 7 migraciones existentes aplicadas limpiamente (`202611280001_foundation` .. `202612120001_fixture_vault`) + `seed`.
- **`pnpm typecheck`:** exitoso (`Scope: 7 of 8 workspace projects` → `Done`, `0` errores).
- **`pnpm lint`:** `eslint apps packages tests` → salida `0` (`0` errores).
- **`pnpm exec vitest run --no-file-parallelism`:** **18/18 archivos aprobados · 202/202 pruebas aprobadas** (`32.04s`):
  - `190` pruebas previas de regresión intactas (`39` OAuth F05, `34` Custodia/renovación F06 incluyendo 100 ciclos y contención, `33` Auth admin F04, `26` Policy F03, `5` Diagnostics BullMQ, `4` Isolation, etc.).
  - **`12` pruebas nuevas en `apps/web/lib/ml-integration.test.ts`:** resumen mínimo y 9 estados, rechazo de `AUTHORIZATION_PENDING`/`commercial:true`/tipos implícitos/fechas imposibles/propiedades extras, validación estricta de `POST /start` (`http://oauthfake:8080/authorization?...` vs orígenes/rutas/fragmentos maliciosos), matriz de acciones y saneado de errores, y aislamiento de perfil servidor (`testing` + `fixture` + `web:3000` vs `development`/`production`/`localhost:3000`).
- **`node /lab/lab.mjs test`:** **79/79 escenarios comerciales PASS**.

### B. Pruebas reales en navegador Chromium (`lumaf061q-browser:test`) vs pruebas interceptadas

#### Verificaciones **reales de extremo a extremo** (sin interceptación de respuestas de negocio):
1. **Guion oficial F05 (`scripts/f05-browser.cjs`) sobre `lumav06q`:** `PASS foreign browser rejected`, `PASS Strict absent on external GET and restored on same-origin POST`, `PASS native 303 confirmation`, `PASS logout blocks callback`.
2. **Aislamiento de host incompatible en `lumav06q`:** petición autenticada con `Host: localhost:3000` a `/integracion/mercadolibre` devolvió fallback `404` de Next sin contenido del módulo, `GET /auth/mercadolibre/connection` devolvió `HTTP 403` y `/` omitió el enlace en la barra lateral.
3. **Flujo real con custodia (`lumav06q` + `compose.vault.yaml`):**
   - Protección F04 previa al streaming (`GET /integracion/mercadolibre` sin sesión → `307 -> /login`).
   - Login real F04 con cookie `lumaes_session` `HttpOnly` + `SameSite=Strict`.
   - Navegación desde barra lateral (`Integración Mercado Libre` en `SISTEMA` antes de `Laboratorio`).
   - `GET /auth/mercadolibre/connection` real → `200` `DISCONNECTED` mínimo sin fila (`Sin registro`, `Autorizar prueba` visible, `Desvincular` ausente).
   - Clic en `Autorizar prueba` → `POST /auth/mercadolibre/start` real (`Content-Type: text/plain`, cuerpo `start`) → navegación a `http://oauthfake:8080/authorization?...` → clic `Continuar prueba` → `/auth/mercadolibre/callback` (`Prueba completada`, consulta limpiada por `history.replaceState`) → retorno a `/integracion/mercadolibre` → `GET` real confirma `200 CONNECTED` (`seller: 101`, `provider: oauthfake`, `environment: testing`, `scope: read`, `Sin renovación registrada`, fechas en Ciudad de México).
   - Prueba de confirmación de baja real: foco inicial en `Cancelar`, `Escape` y `Cancelar` emiten **`0` POST** y restauran foco a `Desvincular`; confirmar emite **`1` POST** (`x-lumaes-action: disconnect`) seguido de **`GET`** confirmatorio → `DISCONNECTED` histórico (`endedAt` presente, `Próxima revisión: No aplica`).
4. **Perfil compatible SIN custodia (`lumav06s` sin `compose.vault.yaml`):**
   - `GET /auth/mercadolibre/connection` real devolvió **`404` con cuerpo vacío**; UI mostró **«Custodia no disponible»**, ocultó `Autorizar prueba` y `Desvincular`, conservó `Actualizar estado` y avisos ficticios.
   - Tras ejecutar el intercambio F05 (`start` → `oauthfake` → `callback` `Prueba completada`, donde el receptor descarta credenciales sin custodia), volver a `/integracion/mercadolibre` volvió a recibir `404` real y mantuvo **«Custodia no disponible»** sin simular conexión.
5. **No regresión en vivo:** capturas y carga en `/`, `/pedidos`, `/productos` y `/laboratorio`, más tema claro/oscuro y verificación sin desbordamiento en `1920x1080`, `1366x768`, `820x1024`, `390x844` y `320x640`, botones móviles `>= 44px` y ausencia total de valores OAuth en `localStorage`/`sessionStorage`.

#### Verificaciones **interceptadas con `page.route`** en Chromium (`lumav06q`):
- Estados de difícil reproducción directa sin alterar trabajos ni corromper credenciales: `REFRESH_REQUIRED`, `REFRESHING`, `REFRESH_UNCERTAIN` (`abandoned`), `REAUTHORIZATION_REQUIRED` (`invalid_grant`), `REVOKED` (`confirmed_revocation`), `DISABLED` (`invalid_client`), `ERROR` (`crypto`).
- Respuestas HTTP con cuerpo vacío `503`, `403` y `401` (verificando limpieza de vista y bloqueo de acciones).
- Respuestas inválidas/incompatibles (`commercial: true`, propiedad privada extra `access_token`, URL de inicio maliciosa `https://evil.invalid/...` sin fuga ni navegación externa) y protección de doble clic en inicio lento (`1` solo `POST`).

### C. Matriz de criterios de aceptación (`AC01`–`AC12`)
| Criterio | Resultado | Resumen de evidencia |
| --- | --- | --- |
| `AC01` | PASS | Ruta `/integracion/mercadolibre` restringida por F04 + `enabled(req)` (`testing`, simulación, `F05_ENABLED=fixture`, `web:3000`); host incompatible y ambientes no autorizados bloqueados en servidor. |
| `AC02` | PASS | Shell LUMAES, navegación, temas, `Cerrar sesión` y `/`, `/pedidos`, `/productos`, `/laboratorio` intactos; 3 avisos ficticios visibles en todos los estados. |
| `AC03` | PASS | `GET /auth/mercadolibre/connection` real en BFF validando resumen mínimo sin fila y resumen completo con fila sin datos hardcodeados. |
| `AC04` | PASS | 9 estados del contrato, `reauthorize`, históricos con `endedAt`, `null` diferenciado de ausencia y `reviewAt` orientativa validados. |
| `AC05` | PASS | `POST /auth/mercadolibre/start` `text/plain` `start`, validación estricta de `http://oauthfake:8080/authorization?...` y rechazo de orígenes/rutas inválidos. |
| `AC06` | PASS | Retorno real desde `oauthfake` sin debilitar `SameSite=Strict`; solo `GET` confirma custodia en `lumav06q`; `404` sin overlay en `lumav06s` muestra `Custodia no disponible`. |
| `AC07` | PASS | Diálogo nativo de desvinculación con texto exacto, `Cancelar` enfocado, `0` POST en Cancel/Escape, `x-lumaes-action: disconnect`, histórico y sin revocación remota. |
| `AC08` | PASS | `401`, `403`, `404`, `503`, cuerpos vacíos, `commercial: true`, llaves extra y transporte incierto bloquean mutaciones sin `json()` incondicional. |
| `AC09` | PASS | Cero fugas de tokens, `state`, códigos, verificadores, cookies o URLs en DOM, consola, almacenamiento web o capturas; sin historial inventado ni refresh manual. |
| `AC10` | PASS | `1920x1080`, `1366x768`, `820x1024`, `390x844` y `320px` sin scroll horizontal; modo oscuro escritorio/móvil verificado visualmente; foco, teclado y áreas táctiles `>= 44px`. |
| `AC11` | PASS | Build, typecheck, lint, `190` regresiones + `12` pruebas nuevas (`202/202` Vitest) y `79/79` escenarios de simulación aprobados. |
| `AC12` | PASS | Paquete ZIP `v06-integracion-mercadolibre-entrega.zip`, índice `README.md` actualizado y entregas previas + entorno habitual intactos. |

---

## 4. Diferencias respecto a la referencia visual

- En estado `DISCONNECTED` mínimo sin fila (`07-desconectado-sin-fila-1920x1080.png`), `spec.md §3` prevalece sobre `referencia.html`: se conservan visibles ambas tarjetas detalladas mostrando explícitamente `Sin registro` en cada campo sin inventar ni ocultar la estructura.
- El botón `Autorizar prueba` ejecuta directamente el flujo real `POST /auth/mercadolibre/start` y navega a `http://oauthfake:8080/authorization?...` en lugar de abrir el diálogo ilustrativo que la maqueta usaba para simular el retorno.
- En la barra inferior móvil de `AppShell.tsx`, se conservaron las etiquetas breves existentes de `v01`–`v05` (`Salud`, `Pedidos`, `Productos`, `Lab`) agregando `Integración` antes de `Lab` (`aria-label="Integración Mercado Libre"`).
- Se omitió por completo la barra de demostración (`Controles exclusivos de maqueta`) y cualquier dato ilustrativo estático en código productivo.

---

## 5. Problemas detectados y resueltos durante QA

- **Botones secundarios durante transición a modo oscuro:** en la primera captura en modo oscuro móvil se observó que `Actualizar estado` y `Desvincular` conservaban brevemente fondo claro durante la transición CSS de `150ms` al usar `bg-[var(--bg-surface)]`. Se homologaron a `bg-[var(--bg-elevated)]` (consistente con `AppShell` y `DashboardClient`), logrando contraste oscuro nítido desde el primer fotograma tras el cambio de tema.
- **Comportamiento de estado HTTP en streaming con `loading.tsx`:** al existir `app/integracion/mercadolibre/loading.tsx`, cuando una petición con sesión vigente llega desde un host incompatible (`Host: localhost:3000`) la respuesta fluye inicialmente con cabecera HTTP `200` antes de resolver el `notFound()` del Server Component dentro del límite Suspense (`NEXT_HTTP_ERROR_FALLBACK;404`), bloqueando igualmente por completo el renderizado del módulo (`0` bytes funcionales filtrados) mientras las rutas BFF devuelven `403` estricto. Es el mismo comportamiento arquitectónico existente en `/laboratorio`, `/productos` y `/pedidos`.

---

## 6. Limitaciones

- **Topología testing interna (`web:3000` / `oauthfake:8080`):** en la infraestructura actual, el flujo OAuth ficticio completo en navegador es ejecutable únicamente dentro de la red interna Docker (`lumaf061q-browser:test`) donde resuelven `web:3000` y `oauthfake:8080`; no es directamente navegable desde el navegador habitual del escritorio Windows sin alterar hosts/guardas (modificación prohibida en esta iteración).
- **Estados de renovación e indisponibilidad interceptados:** conforme a `spec.md §9`, la batería prolongada de 100 ciclos en vivo sobre trabajador `renew` no se forzó manualmente en navegador para fotografiar estados transitorios (`REFRESH_UNCERTAIN`, `503`, `403`, `401`, carga malformada); dichos estados se validaron con respuestas interceptadas mientras la máquina de estados F06 completa siguió verificada por las `34` pruebas de `apps/api/test/vault.test.ts`.

---

## 7. Recomendaciones para futuras iteraciones

1. Si en una fase posterior se requiere estado HTTP `404` literal en las cabeceras de página ante hosts o perfiles incompatibles cuando exista `loading.tsx`, evaluar la validación del perfil directamente en el límite previo al streaming (`proxy.ts`) cuando corresponda.
2. Antes de habilitar operación real, completar los bloqueos descritos en `docs/auditoria/f06-custodia-renovacion-tokens/contrato-ui-v06.md` (`api.lumaes.store` / `manager.lumaes.store` con ticket efímero de un uso bajo HTTPS).

---

## 8. Pendientes de backend

*(Sin cambios realizados en backend durante `v06`; permanecen fuera de alcance / pendientes para fases F07+:)*
- Modelo comercial real, adaptador productivo de Mercado Libre y aprobación de permisos/DevCenter.
- Callback productivo HTTPS entre subdominios con ticket efímero de un uso y rotación de secretos productiva.
- Recepción de notificaciones/webhooks y consulta real de ventas (F07–F09), mensajería comercial, facturación y consulta administrativa de historial de eventos/auditoría (`FixtureAudit`).

---

## 9. Capturas reales (resolución original `1:1`)

### Conectado real en `lumav06q` por resolución (`1920×1080`, `1366×768`, `820×1024`, `390×844`)
![Escritorio conectado 1920x1080](./capturas/01-escritorio-conectado-1920x1080.png)

![Portatil conectado 1366x768](./capturas/02-portatil-1366x768.png)

![Tableta conectado 820x1024](./capturas/03-tableta-820x1024.png)

![Movil conectado 390x844](./capturas/04-movil-390x844.png)

### Modo oscuro real (`1920×1080` y `390×844`)
![Modo oscuro escritorio 1920x1080](./capturas/05-oscuro-escritorio-1920x1080.png)

![Modo oscuro movil 390x844](./capturas/06-oscuro-movil-390x844.png)

### Estados del ciclo con y sin custodia, retorno OAuth y manejo de errores
![Desconectado real sin fila 1920x1080](./capturas/07-desconectado-sin-fila-1920x1080.png)

![Confirmacion explicita de desvinculacion local](./capturas/11-confirmacion-baja-1920x1080.png)

![Baja local con datos historicos reales 1920x1080](./capturas/08-baja-historica-1920x1080.png)

![Perfil compatible sin overlay de custodia HTTP 404 en lumav06s](./capturas/09-sin-custodia-404-1920x1080.png)

![Retorno callback real sin URL ni parametros visibles](./capturas/13-retorno-callback-completado-1920x1080.png)

![Estado REFRESH_UNCERTAIN interceptado 1920x1080](./capturas/10-renovacion-incierta-1920x1080.png)

![Error recuperable HTTP 503 con cuerpo vacio interceptado 1920x1080](./capturas/12-error-recuperable-503-1920x1080.png)

### No regresión de módulos existentes (`1920×1080`)
![No regresion Estado del sistema](./capturas/14-no-regresion-inicio-1920x1080.png)

![No regresion Pedidos pendientes](./capturas/15-no-regresion-pedidos-1920x1080.png)

![No regresion Productos y reglas](./capturas/16-no-regresion-productos-1920x1080.png)

![No regresion Laboratorio](./capturas/17-no-regresion-laboratorio-1920x1080.png)
