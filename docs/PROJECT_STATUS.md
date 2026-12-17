# Memoria operativa · 2026-11-28

## 2026-12-17 · Checkpoint F10.2B prepublicación comercial

Undécimo checkpoint local (`checkpoint-f10-2b-prepublicacion-comercial`) consolidando la implementación comercial en `PREPARACION` (`F10.2B.2`–`F10.2B.2B`) sobre la base `F13.1` + `F13.2` ya versionada. Cero credenciales reales, cero operaciones comerciales reales y entornos del propietario protegidos. Sin push ni publicación externa. Consultar [docs/auditoria/checkpoint-f10-2b-prepublicacion-comercial/resumen.md](auditoria/checkpoint-f10-2b-prepublicacion-comercial/resumen.md) tras el etiquetado.

## 2026-12-17 · F10.2B.2B · Instalación local Windows y preparación controlada de publicación (parcial)

Preparación técnica en Alternativa A completada manteniendo `ML_MODE=PREPARACION`, `market_disabled`, cero operaciones reales, volúmenes `lumaescommercial` vacíos para aprovisionamiento privado y `27` servicios del propietario intactos (`rem.lumaes.store`, `Guacamole`, `lumaf12local`, `lumaes-manager`, `lumaui102`). Verificados: cuotas `preserve()` (`UPGRADE_PRESERVE_IDENTICAL=true`, reserva canónica `176.48 MiB`), `Client Secret` diferido (`DEFERRED_PREPARACION_OK` / `DEFERRED_AUTH_BLOCKED_OK`), overrides Windows/túnel (`docker compose config=0`, `cloudflared ingress validate OK`), telemetría `lumb2aprivate` (`109.32 MiB` reposo / `122.05 MiB` carga, P95 `4.205 ms`, `BACKUP_VERIFY_OK`) y regresión completa (`42/42` Vitest · `771` pruebas, `79/79` escenarios, `results 60 0 51 0`, `14/14` Chromium OAuth y `FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`). Restan pendientes las acciones exclusivas del propietario en Cloudflare/DNS/energía y la validación pública/móvil previa autorización de ventana. Ver `docs/auditoria/f10-2b-2b-publicacion-controlada/resumen.md`.

## 2026-12-17 · F10.2B.2A.1 · Auditoría técnica y prepublicación

Prepublicación auditada y validada: OAuth subdominios en Chromium `14/14`, mediador de egreso separado `egress.cjs` + `api_audit`, receptor `642` avisos (`429` anti-ráfaga `missing-id`, P95 `4.961 ms`), `SECURITY DEFINER` (`commercial_ddl`), `rehydrate` en 8 volúmenes vacíos y `cloudflared ingress validate OK`. Regresión completa posterior al último cambio: `compile`, `typecheck`, `lint`, `42/42` Vitest (`768` pruebas), `79/79` escenarios, `BFF`, `check`, `probe` y UI Playwright `60/60`. `lumaaudit141` y `lumb2aprivate` detenidos con volúmenes conservados; `27` servicios del propietario intactos. Ver `docs/auditoria/f10-2b-2a-1-auditoria-prepublicacion/resumen.md`.

## 2026-12-17 · F10.2B.2A · Implementación del entorno comercial

Entorno comercial `lumaescommercial` implementado y validado sintéticamente (`PREPARACION`, mTLS, roles SQL, `v2.<kid>`, PKCE/cuarentena, receptor P95 `3.623 ms`, respaldo/restauración). Regresión: `765` pruebas en `42` archivos Vitest (`758` base + `7` nuevas), `79` escenarios históricos, BFF/SQL y `60/60` comprobaciones Playwright UI v01–v18 aprobadas. `18` migraciones y `f131.sql`/`f132.sql` intactos. Sin OAuth real, DNS ni publicación. Ver `docs/auditoria/f10-2b-2a-implementacion-entorno-comercial/resumen.md`.

## 2026-12-17 · F10.2B.2 · Preparación comercial privada

Preparación privada. 758 pruebas y 79 escenarios aprobados. Sin DNS para manager, api ni demo en la consulta local. Bloque 140 detenido. Sin OAuth real ni publicación. Ver docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/resumen.md.

## 2026-12-17 · F13.2 · Procesamiento autónomo de ventas sintéticas

758/758 pruebas y 79/79 escenarios. 243 ventas sintéticas, 379 obligaciones terminadas y cinco recuperaciones. Laboratorio 139 detenido con concesiones revocadas. Sin operaciones reales. Ver docs/auditoria/f13-2-procesamiento-autonomo-ventas/resumen.md.

## 2026-12-16 · F13.1 · Principal operativo privado

Sobre el checkpoint F12.6.1 en ebc11e8 se incorporó la identidad sales-reader para recuentos sintéticos con firma Ed25519, concesión OWNER versionada, revocación y recibos transaccionales. La extensión SQL de testing es explícita y conserva las 18 migraciones Prisma y el BAT. No ejecutar los arneses de fallo en una instalación compartida. La sesión humana no concede autoridad a una instancia de servicio.

Regresión completa de 737 pruebas y 79 simulaciones. Evidencia y límites en docs/auditoria/f13-1-principal-operativo-independiente/. F10.2B permanece bloqueada. F13.2 es una propuesta pendiente de autorización. Sin activación comercial ni ejecución autónoma permanente.

## 2026-12-16 · Candidato F12.6.1

Consolidación local de personalizaciones v15–18 y lanzador de Windows con Chrome. scripts/audit-f12-launch.ps1 prepara una copia desechable exclusiva y scripts/audit-f12-recovered.cjs valida lecturas administrativas tras recuperación. Mantener separado lumaf12local. La aceptación rápida no habilita comercio. F10.2B y F13 siguen pendientes. Consultar los resultados posteriores al commit en docs/auditoria/f12-6-1-checkpoint-frontend-personalizaciones cuando estén disponibles.

Las opciones 17 y 18 del BAT usan un evento nativo de WinForms para mostrar y ocultar la contraseña sin depender de la consola de PowerShell. Se comprobaron cuatro clics por ventana con cuentas ficticias. Cerrar y volver a abrir el BAT para cargar el cambio.

## Acceso de prueba en Chrome · 2026-12-15

El BAT usa Google Chrome con perfil aislado y certificado local. Abre Personalizaciones F12 con 10 y consulta su cuenta de prueba con 17 (3450). Para el entorno habitual usa 3 y 18 (3447). Son cuentas distintas. La ventana muestra los datos locales en modo de solo lectura. La cuenta se conserva al reiniciar. La sesión y la conexión simulada tienen vencimientos independientes.


## 2026-12-15 · Personalizaciones F12 en Windows

Usa scripts/actualizar-lumaes.bat, opción 9 para iniciar lumaf12local y 10 para abrir Edge en https://127.0.0.1:3450/login. La cuenta sintética está en .local/lumaf12local/admin.private.json. La opción 11 actualiza con respaldo, 12 cambia de generación con confirmación, 13–15 muestran estado, registros y validación, 16 detiene sin borrar. Si recibes 429 espera cinco minutos. Las opciones 1–8 siguen correspondiendo al entorno anterior. Consulta la [guía del propietario](auditoria/f12-6a-lanzador-local-personalizaciones/guia-pruebas-propietario.md) y el [informe F12.6A](auditoria/f12-6a-lanzador-local-personalizaciones/resumen.md). Suite final 724/724, 79 escenarios históricos y persistencia de 500 piezas en 86020. Auditoría 133 detenida. Sin nuevo checkpoint.

## 2026-12-15 · F12.6 · Preparación de personalizaciones

[Bandeja, liberaciones históricas y cuatro guías de integración](auditoria/f12-6-preparacion-frontend-personalizaciones/resumen.md). Perfil privado f12 con 60 ventas. Suite 689/689, 79 escenarios y 60 comprobaciones de navegador. Sin cambios visuales ni migraciones. lumaaudit131 detenido. Cambios locales sin commit. Esperar autorización para otra fase.

## F12.5 · Consolidación local de F12

Candidato con las migraciones 15 a 18 y pruebas privadas de respuestas, custodia, instrucciones, suficiencia y trabajo sintético. Ejecutar scripts/audit-f12.ps1 en un clon limpio con bloque libre. La validación y el identificador final se documentan después del commit. No activar integración real ni avanzar de fase.

## F12.4 · 14 de diciembre de 2026

F12.4 validada en testing privado. 680 pruebas y 79 escenarios aprobados. Sin acciones comerciales, físicas ni logísticas. Continúan bloqueadas F10.2B e integración real. [Informe](auditoria/f12-4-aprobacion-preparacion-produccion/resumen.md).

## F12.3 · 14 de diciembre de 2026

F12.3 validada en testing privado. 647 pruebas y 79 escenarios aprobados. SUFFICIENT no autoriza producción ni mensajería. F10.2B e integración comercial siguen bloqueadas. [Informe](auditoria/f12-3-validacion-cobertura-suficiencia/resumen.md).

## F12.2 · 14 de diciembre de 2026

F12.2 validada en testing privado. Suite 618/618, laboratorio 79/79, 100 ciclos concurrentes de edición. La asignación numérica no implica suficiencia ni aprobación. F10.2B e integración real siguen bloqueadas. [Informe](auditoria/f12-2-instrucciones-personalizacion-piezas/resumen.md).

## F12.1 · 14 de diciembre de 2026

Recepción privada de respuestas mediante SalesNotice y ReplyFlow. Migración 15, BuyerReply, ReplySource, ReplyAudit y operación replyPage. Revisión conservadora en F11. 597/597 pruebas, 79 escenarios y 100 ciclos concurrentes con 100 identidades únicas. lumaaudit126 detenido. Sin activación comercial. Ver docs/auditoria/f12-1-recepcion-respuestas-comprador/resumen.md para alcance y límites de custodia. F12.2 y F13 pendientes de autorización.


## F11.5.1 · 14 de diciembre de 2026

Candidato local de F11.5 y vistas v11–v14. Validación independiente y resultado de etiqueta en docs/auditoria/f11-5-1-checkpoint-frontend-automatizacion. Sin autorización comercial ni inicio de fases posteriores.


## F11.5 · Preparación para Antigravity

POST /api/admin/catalog incorpora productos paginados, plantillas locales, consulta por venta e indicadores filtrables. Migración aditiva 14. Vitest 548/548, laboratorio 79/79 y tres perfiles verificados en lumaaudit124, detenido. Sin cambios visuales ni autorización comercial. Para actualizar, opción 2 del BAT y opción 4 para carga explícita de muestras. Ver docs/auditoria/f11-5-preparacion-frontend-automatizacion/resumen.md y cuatro handoffs. Pendiente referencia v11, sin iniciar etapas posteriores.


## F11.4 · 13 de diciembre de 2026

Candidato local sobre fe19971. Consolida F10.2A.2 y F11.1–3, con trece migraciones y envío exclusivo de ensayo. La etiqueta depende de la reconstrucción independiente. Consultar el informe posterior en docs/auditoria/f11-4-checkpoint-automatizacion-personalizacion. Continúan bloqueadas las operaciones comerciales y las fases siguientes.


## F11.3 · 2026-12-13

[Despacho privado y recuperación](auditoria/f11-3-envio-seguro-mensajes/resumen.md). Migración 13, suite completa de 520 pruebas, 79 escenarios históricos y 100 ciclos sin transmisiones duplicadas observadas. lumaaudit122 detenido. Sin operación comercial, cambios visuales ni checkpoint. F11.4 y F12 requieren autorización separada.

## F11.2 · 2026-12-13

[Decisiones y borradores locales](auditoria/f11-2-motor-decisiones-personalizacion/resumen.md). Migración 12, suite final de 490 pruebas, 79 escenarios históricos y cien ciclos sin duplicados observados. lumaaudit121 detenido, oauthfake terminó con código 137. Sin escritura comercial ni automatización. Las fases siguientes requieren autorización.

## F11.1 · 2026-12-13

[Catálogo y reglas de personalización](auditoria/f11-1-catalogo-reglas-personalizacion/resumen.md). Migración 11 aditiva, clasificación por variante, revisiones y evaluación local de órdenes. Pasaron 427 pruebas previas y 30 nuevas, 79 escenarios y los casos A–J. lumaaudit120 detenido. Sin conexión comercial, automatización ni cambios visuales. F11.2 y UI v11 pendientes de autorización.

## F10.2A.2 · 2026-12-13

[Estabilización privada](auditoria/f10-2a-2-estabilizacion-comercial/resumen.md). OAuth entre sitios, protección SSR, cobertura temporal y corte en dos procesos validados. Pasaron 427 pruebas, 79 escenarios, 10 migraciones y 110 combinaciones de interfaz. lumaaudit119 detenido. Continúan bloqueados el alta y el transporte comerciales. F10.2B y F11 requieren autorización independiente.

## F10.2A.1 · 2026-12-13

[Candidato local](CONSOLIDACION-F10-2A-1.md) con BFF privado, UI v07–v10 y lanzador Windows. Mantener el aislamiento de testing y el bloqueo comercial. Sin avance de fase.

## F10.2A · 2026-12-13

[Preparación frontend](auditoria/f10-2a-preparacion-frontend/resumen.md) concluida en testing privado con cuatro consultas de lectura, 395 pruebas y 79 escenarios aprobados. [Arranque para Antigravity](auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md). Backend en pausa. El diseño v07 queda pendiente de autorización. Sin conexión comercial ni cambios visuales.

## F10 · 2026-12-12

[Integración privada de monitoreo](auditoria/f10-integracion-monitoreo/resumen.md). TLS, OAuth entre hosts, servicios y recuperación probados con contratos aislados. Pasaron 363 pruebas y 79 escenarios. Sin activación comercial ni migración adicional. R2 comercial sigue abierto. No avanzar sin autorización.


## F09 · 2026-12-12

[Procesamiento y sincronización de ventas](auditoria/f09-procesamiento-sincronizacion-ventas/resumen.md) en contratos privados. Décima migración validada solo en laboratorio. Pasaron 327 pruebas y 79 escenarios. Sin ruta comercial ni automatización. R2 comercial sigue abierto. Esperar autorización para F10.


## F08 · 2026-12-12

[Adaptador Marketplace MLM](auditoria/f08-adaptador-mercadolibre/resumen.md) con consultas controladas, OAuth y custodia separados. Migración 9 validada solo en laboratorio. Pasaron 285 pruebas y 79 escenarios. Tráfico comercial deshabilitado. Pendientes HTTPS entre subdominios, permisos, transporte autorizado y R2 comercial. Esperar autorización para F09.


## F07 · Recepción sintética

[Recepción durable y recuperación R2](auditoria/f07-recepcion-durable-webhooks/resumen.md) solo en testing con overlay explícito. Octava migración validada en bases aisladas. UI v06 conservada. No usar /lab/events para recepción productiva. Quedan pendientes habilitación comercial, consolidación Git y autorización independiente de F08.


## F06 · 12 de diciembre de 2026

[Custodia cifrada y renovación](auditoria/f06-custodia-renovacion-tokens/resumen.md) en testing con proveedor ficticio. Séptima migración validada en recursos aislados. La operación comercial continúa bloqueada. Conservar F05 y F06 pendientes de consolidación y no reutilizar el laboratorio para producción.


## F05 · 12 de diciembre de 2026

[OAuth con PKCE S256](auditoria/f05-oauth-pkce/resumen.md) disponible exclusivamente en testing aislado con proveedor ficticio. Se mantiene la sesión Strict F04. Sin cuenta comercial, custodia ni activación del entorno habitual. Pendientes la aprobación independiente de DevCenter y la autorización de F06. Usar el overlay de pruebas indicado en el informe y conservar las restricciones F03.


## Alta de reglas y guías

Entrega local cerrada. El formulario de /laboratorio permite crear reglas mixtas y estándar. Se verificaron las altas desde el BFF, persistencia consultada en NestJS, rechazo de duplicados con 409 y lectura del PNG original. Vitest aprobó 31 pruebas. Queda pendiente validar el mapeo con ventas reales.


## Cierre de fase 4 · 29 de noviembre de 2026

Fase 4 cerrada para el laboratorio local. La integración web, BFF y NestJS conserva las reglas, el detalle y las imágenes del contrato. Pasaron la compilación, typecheck, lint, las 25 pruebas Vitest y los 79 escenarios del simulador. Se verificó en Edge la recuperación de un PNG que falla durante la carga inicial, en escritorio y móvil emulado. La integración con Mercado Libre real sigue pendiente.

## Guías de grabado por publicación

El backend del simulador selecciona plantilla y PNG por publicación y variante. Se probaron 79 escenarios y se verificaron cinco detalles de pedido vía API.


## Solicitud automática de personalización

Automatización local de la solicitud inicial disponible para las ventas simuladas. Se verificaron los 75 escenarios, incluidos venta mixta, estándar, duplicados y entrega incierta. La integración real y la configuración de SKU del negocio están pendientes.


## Pedidos de corridas del laboratorio

Las nuevas ejecuciones desde el laboratorio web que obtienen una venta guardan el pedido principal en PostgreSQL. La bandeja comparte búsqueda, filtros, paginación y conteos entre estos pedidos y los siete ejemplos iniciales.


## Fase 4 · Integración local del taller

El tablero y los pedidos consultan NestJS y muestran siete pedidos sintéticos reproducibles. El laboratorio ejecuta escenarios por medio de la API y WireMock. Las corridas conservan su identificador y sus recibos. La consulta de pedidos sigue usando fixtures compartidos.


## Actualización vigente · Fase 3

Fase actual: 3, simulador técnico implementado y validado. Directorio definitivo D:\Desarrollo\LumaesManager. Los siete contenedores de desarrollo pasaron sus verificaciones de salud. El ensayo completo aprobó 74 casos y la regresión de fase 2 aprobó 10 pruebas. Ver [informe](SIMULATION_SCENARIOS.md). Próxima fase propuesta: interfaz y dashboard, pendiente de autorización.

Fase actual: 2, infraestructura local y primera migración. El [informe de fase 2](FASE_2.md) contiene las evidencias. Historial de fase 1: Se crearon árbol, especificaciones del MVP, modelo lógico, matriz de tecnología, fuentes oficiales, plan de pruebas, 12 diagramas y 14 ADR. Aplicaciones, servicios y migraciones quedan para fases autorizadas posteriores.

## Decisiones y pendientes
El propietario fijó raíz D:, fase documental, infraestructura aislada, Windows local, Git local con publicación a cargo del propietario y efectos externos desactivados. Diseño propuesto: monolito modular, puertos y adaptadores, outbox, sesiones revocables y archivos privados. Node 24 y Prisma 7 quedaron fijados y probados en F2. Quedan por acordar la política de confirmación, ventanas de seguimiento, retención y RPO/RTO. Las credenciales y autorización del canal siguen pendientes y solo condicionan pruebas reales. La F2 fue autorizada expresamente; el siguiente hito requiere autorización de F3.

## Continuidad tras el primer commit
El propietario publicó e75f3eb en main. Se actualizaron las instrucciones de agentes, desarrollo, ADR-014, riesgos, estado, transferencia y changelog. Esa intervención precedió a la autorización de F2.

## Registro de intervención
Raíz inicialmente vacía. Archivos nuevos: AGENTS.md, README.md, CHANGELOG.md; bajo docs, REQUIREMENTS, ARCHITECTURE, TECH_STACK, DATABASE, SECURITY, INTEGRATION_MERCADOLIBRE, SIMULATOR, AUTOMATION, UI_UX, DEVELOPMENT, TESTING, DEPLOYMENT, ROADMAP, PROJECT_STATUS, HANDOFF y RISKS (todos .md); decisions/ADR.md y diagrams/ARQUITECTURA.md. Directorios de aplicaciones, paquetes, infraestructura, scripts y pruebas reservados.

Comprobaciones de entorno: raíz efectiva verificada, versiones de host contrastadas con PATH del agente, ocho contenedores existentes enumerados en modo lectura. Fuentes oficiales de Node, frameworks, ORM, gestor, colas y canal consultadas. El [acta](handoff/VERIFICACION.md) registra las verificaciones de cierre. Sin instalaciones ni pruebas de ejecución del producto. Registro histórico de cierre de F1. La base ejecutable utiliza Node 24 aislado.

Contexto para la colaboración de Antigravity en el frontend: [guía de transferencia](handoff/FRONTEND.md).


## F02 · 11 de diciembre de 2026

[Estabilización de BullMQ y reproducción local](auditoria/f02-estabilizacion/resumen.md). Pasaron 53 pruebas, 79 escenarios y 300 ciclos en testing aislado. Revisión local pendiente de versionado. F03 no iniciada.
