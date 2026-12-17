# Historial de cambios

## 2026-12-17 · Checkpoint F10.2B prepublicación comercial (`checkpoint-f10-2b-prepublicacion-comercial`)

Consolidación local del entorno comercial independiente (`infrastructure/commercial/*`, `infrastructure/docker/compose.commercial*.yaml`, `scripts/commercial-*`, `apps/api/test/commercial-environment.test.ts`, adaptadores `apps/web/lib/ml-integration.ts`) y auditorías `F10.2B.2` a `F10.2B.2B` conservando íntegramente `F13.1` y `F13.2` (`HEAD 69273a0f`), `18` migraciones Prisma, `f131.sql`/`f132.sql`, `ML_MODE=PREPARACION` y `market_disabled`. Consultar identificadores y evidencias posteriores al commit en `docs/auditoria/checkpoint-f10-2b-prepublicacion-comercial/`.

## 2026-12-17 · F10.2B.2B · Instalación local Windows y preparación controlada de publicación (estado parcial)

Se completó la preparación ejecutable de la Alternativa A en Windows 11 Pro / Docker Desktop sin publicar servicios externos ni iniciar OAuth real (`ML_MODE=PREPARACION`, `market_disabled`, volúmenes `lumaescommercial` vírgenes para credenciales reales del propietario): se corrigieron las cuotas independientes de `preserve()` en [schema.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/schema.sql) y [guard_v2.sql](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/guard_v2.sql) (`missing-id <= 20 000`, `variant <= 45 000`, reserva canónica real `176.48 MiB`), se agregó soporte seguro de `Client Secret` diferido hasta `F10.2B.3` y exportación exclusiva de `proxy.crt`/`tunnel.json` (`65532:65532 0400`) en [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) y [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs), se crearon los overrides [compose.commercial.windows.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.windows.yaml) y [compose.commercial.tunnel.yaml](file:///D:/Desarrollo/LumaesManager/infrastructure/docker/compose.commercial.tunnel.yaml) junto a los asistentes privados Windows (`scripts/commercial-{provision,backup,control,host-inventory,quota-test}.ps1`), se midió consumo/latencia en `lumb2aprivate` y se aprobó regresión completa (`42/42` Vitest / `771/771`, `79/79` escenarios, `60` visuales, `14/14` Chromium OAuth, `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`). Pendiente de acciones presenciales del propietario en Cloudflare/DNS/energía y validación externa autorizada. Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2A.1 · Auditoría técnica y cierre de impedimentos de prepublicación

Se resolvió OAuth PKCE entre subdominios (`GET /auth/mercadolibre/prepare`, `__Host-flow`, `/integracion/mercadolibre/continue`, `Referrer-Policy: same-origin` en panel HTML, `accept` en proxy y `fetch` con CSP nonce; 14/14 escenarios aprobados en Headless Chromium real), se incorporó el mediador de egreso y auditoría API (`infrastructure/commercial/egress.cjs`, tabla `api_audit` y contratos `MlApiConsumptionSummary` en `apps/web/lib/ml-integration.ts`), se reforzó el receptor contra saturación `missing-id`/`variant` (`429`), `healthcheck.cjs` mTLS, recuperación integral `provision restore` / `rehydrate` y validación offline de `tunnel.yml`, manteniendo `PREPARACION`, `market_disabled` y cero operaciones reales. Ver `docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/resumen.md`.

## 2026-12-17 · F10.2B.2A · Implementación del entorno comercial

Se completó y endureció el entorno comercial aislado (`infrastructure/docker/compose.commercial.yaml`, `infrastructure/commercial/*`), custodia AES-256-GCM versionada (`v2.<kid>`), cuarentena OAuth/PKCE, receptor durable de notificaciones, proxy HTTPS con mTLS, roles SQL limitados, respaldo cifrado y presentación UI mínima (`apps/web/lib/ml-integration.ts`, `apps/api/test/commercial-environment.test.ts`), manteniendo `PREPARACION`, `market_disabled` y `0` operaciones reales. Ver `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2 · Preparación comercial privada

Se añadió scripts/b2-trial.cjs para ensayo HTTPS privado con PostgreSQL y se documentaron publicación, custodia y controles de acceso. Ver docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/resumen.md.

## 2026-12-17 · F13.2 · Procesamiento autónomo de ventas sintéticas

Agente de ventas sintéticas, mediador privado, permisos explícitos, recibos transaccionales y extensión SQL versionada sobre las 18 migraciones existentes. Ver docs/auditoria/f13-2-procesamiento-autonomo-ventas/resumen.md.

## 2026-12-16 · F13.1 · Principal operativo privado

Sobre el checkpoint F12.6.1 en ebc11e8 se incorporó la identidad sales-reader para recuentos sintéticos con firma Ed25519, concesión OWNER versionada, revocación y recibos transaccionales. La extensión SQL de testing es explícita y conserva las 18 migraciones Prisma y el BAT. No ejecutar los arneses de fallo en una instalación compartida. La sesión humana no concede autoridad a una instancia de servicio.

Regresión completa de 737 pruebas y 79 simulaciones. Evidencia y límites en docs/auditoria/f13-1-principal-operativo-independiente/. F10.2B permanece bloqueada. F13.2 es una propuesta pendiente de autorización. Sin activación comercial ni ejecución autónoma permanente.

## 2026-12-16 · Candidato F12.6.1

Consolidación local de personalizaciones v15–18 y lanzador de Windows con Chrome. scripts/audit-f12-launch.ps1 prepara una copia desechable exclusiva y scripts/audit-f12-recovered.cjs valida lecturas administrativas tras recuperación. Mantener separado lumaf12local. La aceptación rápida no habilita comercio. F10.2B y F13 siguen pendientes. Consultar los resultados posteriores al commit en docs/auditoria/f12-6-1-checkpoint-frontend-personalizaciones cuando estén disponibles.

Las opciones 17 y 18 del BAT usan un evento nativo de WinForms para mostrar y ocultar la contraseña sin depender de la consola de PowerShell. Se comprobaron cuatro clics por ventana con cuentas ficticias. Cerrar y volver a abrir el BAT para cargar el cambio.

## Acceso de prueba en Chrome · 2026-12-15

El BAT usa Google Chrome con perfil aislado y certificado local. Abre Personalizaciones F12 con 10 y consulta su cuenta de prueba con 17 (3450). Para el entorno habitual usa 3 y 18 (3447). Son cuentas distintas. La ventana muestra los datos locales en modo de solo lectura. La cuenta se conserva al reiniciar. La sesión y la conexión simulada tienen vencimientos independientes.


## 2026-12-15 · Personalizaciones F12 en Windows

Usa scripts/actualizar-lumaes.bat, opción 9 para iniciar lumaf12local y 10 para abrir Edge en https://127.0.0.1:3450/login. La cuenta sintética está en .local/lumaf12local/admin.private.json. La opción 11 actualiza con respaldo, 12 cambia de generación con confirmación, 13–15 muestran estado, registros y validación, 16 detiene sin borrar. Si recibes 429 espera cinco minutos. Las opciones 1–8 siguen correspondiendo al entorno anterior. Consulta la [guía del propietario](docs/auditoria/f12-6a-lanzador-local-personalizaciones/guia-pruebas-propietario.md) y el [informe F12.6A](docs/auditoria/f12-6a-lanzador-local-personalizaciones/resumen.md). Suite final 724/724, 79 escenarios históricos y persistencia de 500 piezas en 86020. Auditoría 133 detenida. Sin nuevo checkpoint.

## 2026-12-15 · F12.6 · Preparación de personalizaciones

[Bandeja, liberaciones históricas y cuatro guías de integración](docs/auditoria/f12-6-preparacion-frontend-personalizaciones/resumen.md). Perfil privado f12 con 60 ventas. Suite 689/689, 79 escenarios y 60 comprobaciones de navegador. Sin cambios visuales ni migraciones. lumaaudit131 detenido. Cambios locales sin commit. Esperar autorización para otra fase.

## F12.5 · Consolidación local de F12

Candidato con las migraciones 15 a 18 y pruebas privadas de respuestas, custodia, instrucciones, suficiencia y trabajo sintético. Ejecutar scripts/audit-f12.ps1 en un clon limpio con bloque libre. La validación y el identificador final se documentan después del commit. No activar integración real ni avanzar de fase.

## F12.4 · 14 de diciembre de 2026

Revisión explícita de mensajes, aprobación, liberación, lotes, incidencias, reposiciones y verificación local sintética. Migración 18 aditiva para WorkEvent. [Informe](docs/auditoria/f12-4-aprobacion-preparacion-produccion/resumen.md).

## F12.3 · 14 de diciembre de 2026

Motor determinista de cobertura y suficiencia con requisitos explícitos por versión de regla, evaluación histórica y páginas de ordinales. Migración 17 aditiva. Se conserva la barrera de contacto. [Informe](docs/auditoria/f12-3-validacion-cobertura-suficiencia/resumen.md).

## F12.2 · 14 de diciembre de 2026

Se añaden revisiones cifradas por línea, grupos y excepciones, importación confirmada, acceso individual a mensajes y custodia versionada de testing. Migración 16 aditiva. Se conserva la barrera comercial. [Informe](docs/auditoria/f12-2-instrucciones-personalizacion-piezas/resumen.md).

## F12.1 · 14 de diciembre de 2026

Recepción privada de respuestas mediante SalesNotice y ReplyFlow. Migración 15, BuyerReply, ReplySource, ReplyAudit y operación replyPage. Revisión conservadora en F11. 597/597 pruebas, 79 escenarios y 100 ciclos concurrentes con 100 identidades únicas. lumaaudit126 detenido. Sin activación comercial. Ver docs/auditoria/f12-1-recepcion-respuestas-comprador/resumen.md para alcance y límites de custodia. F12.2 y F13 pendientes de autorización.


## F11.5.1 · 14 de diciembre de 2026

Candidato local de F11.5 y vistas v11–v14. Validación independiente y resultado de etiqueta en docs/auditoria/f11-5-1-checkpoint-frontend-automatizacion. Sin autorización comercial ni inicio de fases posteriores.


## F11.5 · Preparación para Antigravity

POST /api/admin/catalog incorpora productos paginados, plantillas locales, consulta por venta e indicadores filtrables. Migración aditiva 14. Vitest 548/548, laboratorio 79/79 y tres perfiles verificados en lumaaudit124, detenido. Sin cambios visuales ni autorización comercial. Para actualizar, opción 2 del BAT y opción 4 para carga explícita de muestras. Ver docs/auditoria/f11-5-preparacion-frontend-automatizacion/resumen.md y cuatro handoffs. Pendiente referencia v11, sin iniciar etapas posteriores.


## F11.4 · 13 de diciembre de 2026

Candidato local sobre fe19971. Consolida F10.2A.2 y F11.1–3, con trece migraciones y envío exclusivo de ensayo. La etiqueta depende de la reconstrucción independiente. Consultar el informe posterior en docs/auditoria/f11-4-checkpoint-automatizacion-personalizacion. Continúan bloqueadas las operaciones comerciales y las fases siguientes.


## F11.3 · 2026-12-13

[Despacho privado y recuperación](docs/auditoria/f11-3-envio-seguro-mensajes/resumen.md). Migración 13, suite completa de 520 pruebas, 79 escenarios históricos y 100 ciclos sin transmisiones duplicadas observadas. lumaaudit122 detenido. Sin operación comercial, cambios visuales ni checkpoint. F11.4 y F12 requieren autorización separada.

## F11.2 · 2026-12-13

[Decisiones y borradores locales](docs/auditoria/f11-2-motor-decisiones-personalizacion/resumen.md). Migración 12, suite final de 490 pruebas, 79 escenarios históricos y cien ciclos sin duplicados observados. lumaaudit121 detenido, oauthfake terminó con código 137. Sin escritura comercial ni automatización. Las fases siguientes requieren autorización.

## F11.1 · 2026-12-13

[Catálogo y reglas de personalización](docs/auditoria/f11-1-catalogo-reglas-personalizacion/resumen.md). Migración 11 aditiva, clasificación por variante, revisiones y evaluación local de órdenes. Pasaron 427 pruebas previas y 30 nuevas, 79 escenarios y los casos A–J. lumaaudit120 detenido. Sin conexión comercial, automatización ni cambios visuales. F11.2 y UI v11 pendientes de autorización.

## F10.2A.2 · 2026-12-13

[Estabilización privada](docs/auditoria/f10-2a-2-estabilizacion-comercial/resumen.md). OAuth entre sitios, protección SSR, cobertura temporal y corte en dos procesos validados. Pasaron 427 pruebas, 79 escenarios, 10 migraciones y 110 combinaciones de interfaz. lumaaudit119 detenido. Continúan bloqueados el alta y el transporte comerciales. F10.2B y F11 requieren autorización independiente.

## F10.2A.1 · 2026-12-13

[Candidato local](docs/CONSOLIDACION-F10-2A-1.md) con BFF privado, UI v07–v10 y lanzador Windows. Mantener el aislamiento de testing y el bloqueo comercial. Sin avance de fase.

## F10.2A · 2026-12-13

[Preparación frontend](docs/auditoria/f10-2a-preparacion-frontend/resumen.md) concluida en testing privado con cuatro consultas de lectura, 395 pruebas y 79 escenarios aprobados. [Arranque para Antigravity](docs/auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md). Backend en pausa. El diseño v07 queda pendiente de autorización. Sin conexión comercial ni cambios visuales.

## F10 · 2026-12-12

[Integración privada de monitoreo](docs/auditoria/f10-integracion-monitoreo/resumen.md). TLS, OAuth entre hosts, servicios y recuperación probados con contratos aislados. Pasaron 363 pruebas y 79 escenarios. Sin activación comercial ni migración adicional. R2 comercial sigue abierto. No avanzar sin autorización.


## F09 · 2026-12-12

[Procesamiento y sincronización de ventas](docs/auditoria/f09-procesamiento-sincronizacion-ventas/resumen.md) en contratos privados. Décima migración validada solo en laboratorio. Pasaron 327 pruebas y 79 escenarios. Sin ruta comercial ni automatización. R2 comercial sigue abierto. Esperar autorización para F10.


## F08 · 2026-12-12

[Adaptador Marketplace MLM](docs/auditoria/f08-adaptador-mercadolibre/resumen.md) con consultas controladas, OAuth y custodia separados. Migración 9 validada solo en laboratorio. Pasaron 285 pruebas y 79 escenarios. Tráfico comercial deshabilitado. Pendientes HTTPS entre subdominios, permisos, transporte autorizado y R2 comercial. Esperar autorización para F09.


## F07 · Recepción sintética

[Recepción durable y recuperación R2](docs/auditoria/f07-recepcion-durable-webhooks/resumen.md) solo en testing con overlay explícito. Octava migración validada en bases aisladas. UI v06 conservada. No usar /lab/events para recepción productiva. Quedan pendientes habilitación comercial, consolidación Git y autorización independiente de F08.


## F06 · 12 de diciembre de 2026

[Custodia cifrada y renovación](docs/auditoria/f06-custodia-renovacion-tokens/resumen.md) en testing con proveedor ficticio. Séptima migración validada en recursos aislados. La operación comercial continúa bloqueada. Conservar F05 y F06 pendientes de consolidación y no reutilizar el laboratorio para producción.


## F05 · 12 de diciembre de 2026

[OAuth con PKCE S256](docs/auditoria/f05-oauth-pkce/resumen.md) disponible exclusivamente en testing aislado con proveedor ficticio. Se mantiene la sesión Strict F04. Sin cuenta comercial, custodia ni activación del entorno habitual. Pendientes la aprobación independiente de DevCenter y la autorización de F06. Usar el overlay de pruebas indicado en el informe y conservar las restricciones F03.


## Alta de reglas y guías

Se integró el formulario Nueva regla con los endpoints de creación. La comprobación de cierre cubrió reglas mixtas y estándar, respuesta 409 ante duplicados y recuperación del PNG a través del BFF.

El laboratorio permite insertar guías PNG y reglas por publicación. El worker consulta las reglas persistidas junto con los ejemplos iniciales.


## Cierre de fase 4 · 29 de noviembre de 2026

Se cerró la integración de guías de grabado en el laboratorio. El detalle recupera una miniatura fallida incluso cuando el error ocurre durante la carga inicial. La recarga conserva los demás adjuntos y evita repetir el envío al comprador.

## Guías de grabado por publicación

Las solicitudes simuladas incluyen texto y guías PNG por publicación en un solo envío. Se incorporaron variantes sin grabado, pedidos con dos guías y estados de revisión ante guías ausentes o rechazadas.


## Solicitud automática de personalización

El worker procesa avisos de venta simulados y solicita instrucciones solo para los artículos personalizados. El escenario auto-mixto reproduce dos lapiceros y un posavasos con aviso duplicado.


## Pedidos de corridas del laboratorio

La bandeja y el tablero incluyen los pedidos principales de nuevas corridas web. Se verificaron B y G concurrentes, el filtro de incompletos, el detalle y sus conteos.


## Fase 4 · Integración local del taller

Se conectaron las pantallas del taller con las lecturas de NestJS y la ejecución de escenarios WireMock. Las operaciones de escritura usan una clave interna del laboratorio y el restablecimiento global exige confirmación.


## Actualización vigente · Fase 3

2026-11-28 · Fase 3. WireMock 3.13.2, adaptador aislado, receptor de notificaciones sintéticas, 74 escenarios, inspección de historial y colección Bruno. Sin cambios en el esquema de F2.


## 0.1.0 · 2026-11-28 · Infraestructura y base de datos
Monorepo pnpm, web de estado, API técnica, worker BullMQ, datos ficticios, migración inicial, pruebas y recuperación local. Se corrigieron permisos DDL, publicación en loopback y espera de la conexión de la cola. [Informe y operación](docs/FASE_2.md).

## 2026-11-28 · Flujo de trabajo con Git
El propietario publicó el primer commit y reservó para sí la publicación de cambios posteriores. Se actualizaron las instrucciones de trabajo y transferencia.

## 2026-11-28 · Arquitectura inicial · Fase 1
Primera entrega documental, sin versión semántica de aplicación. Se reservaron procesos, paquetes, infraestructura y pruebas. Se definieron requisitos, modelo lógico, estados, motivos de contacto, recuperación de trabajos, simulación y transferencia entre agentes.

Decisiones propuestas en [ADR](docs/decisions/ADR.md). Se distinguió el Node del host del runtime de Codex y se dejó pendiente la selección compatible con Prisma. El alcance de mensajería real sigue condicionado a permisos y restricciones por operación. La revisión inicial se recoge en [verificación](docs/handoff/VERIFICACION.md).

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](docs/handoff/FRONTEND.md).


## F02 · 11 de diciembre de 2026

[Estabilización de BullMQ y reproducción local](docs/auditoria/f02-estabilizacion/resumen.md). Pasaron 53 pruebas, 79 escenarios y 300 ciclos en testing aislado. Revisión local pendiente de versionado. F03 no iniciada.
