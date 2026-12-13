# UI/UX v09 — Monitoreo operativo de integración

## Alcance y base de trabajo

Proyecto `D:\Desarrollo\LumaesManager`. F10.2A, v07 y v08 están entregadas. Baseline reportado: 410 pruebas en 24 archivos, 79 escenarios, 10 migraciones. Esta entrega es exclusivamente frontend; conservar los cambios locales anteriores. El prototipo HTML autónomo y PNG son referencias, no implementación ni prueba del backend. La fuente normativa es `docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v09-monitoreo.md`, `contratos-administrativos.md`, `datos-testing-frontend.md`, `guia-entorno-antigravity.md`, `seguridad-aislamiento.md` y el contrato ejecutable `packages/contracts/src/admin-sales.ts`. Revisar AGENTS.md y las entregas v06–v08.

## Navegación y diseño

- Conservar `/integracion/mercadolibre`, sin nueva entrada de menú. Separar mediante dos vistas internas accesibles: **Conexión de laboratorio** (v06 existente, conservar comportamiento y permisos) y **Monitoreo de contrato** (v09). El nombre, disposición y selección inicial son propuestas; preservar compatibilidad de retornos OAuth v06, incluyendo callback y navegación previa. No mostrar las acciones de v06 junto al diagnóstico de contrato ni asociar la conexión v06 con MarketConnection. Preferir que el acceso previo a v06 conserve su vista por defecto; ofrecer enlace/tab claro a monitoreo y estado seleccionable mediante navegación segura, sin cambiar el modo del backend.
- Reusar guardas server-side de contrato usadas por v07/v08 y protección F04 (verificar perfil real, host interno y camino TLS existente, no ampliar la lista de hosts). Fuera de perfil, mostrar no disponible sin consultar BFF ni sustituir con Laboratorio. No romper la disponibilidad histórica v06 donde esté autorizada.
- En monitor: encabezado, botón Actualizar consulta (GET local), franja permanente Solo lectura / Contrato de prueba / Testing / comercial y automatización deshabilitados; aclarar instantánea persistida, no monitoreo en vivo. Alertas visibles antes de KPIs. Cuatro indicadores compactos y dos columnas: conexión, obligaciones y cursores; servicios y seguridad. En tableta/móvil, una columna, KPIs en dos columnas o una si necesario, sin scroll horizontal de la página. Conservar tema y tipografía del sistema; no cambiar estilos globales ni imagen de navegador para corregir fontconfig. No usar colores como único significado.
- Prototipo: controles locales de escenarios, tab v06 ilustrativo y cambio de tema para demostración; no copiar selectores de escenarios, placeholders ni navegación simulada a la app. La referencia normal usa JSON documentado; fechas/IDs de la semilla real pueden variar.

## Contrato único del monitor

`GET /api/admin/integration`, sin parámetros. Importar `IntegrationSnapshot` y `readIntegration` desde `@lumaes/contracts`; revisar implementación efectiva. Fetch relativo con `cache: 'no-store'`, `credentials: 'same-origin'`, sin cabeceras de identidad. Comprobar HTTP antes del decodificador. Exigir `source=contract`, `environment=testing`, `commercial=false`, `automationAllowed=false` y, cuando exista, `summary.automationAllowed=false`. No ampliar contrato, BFF ni backend. No realizar polling continuo ni solicitudes al proveedor; Actualizar solo relee la instantánea. Cancelar lecturas al desmontar o cambiar de vista y evitar respuestas tardías. No presentar datos obsoletos como vigentes; ante fallo quitar valores o indicar indisponibilidad inequívoca.

### Mapeo fiel de campos

| Área | Campos | Regla |
|---|---|---|
| Identidad | source, environment, commercial, automationAllowed, mode | snapshot es instantánea, no modo comercial ni interruptor |
| Conexión | connection.status, expiresAt, reviewAt, renewedAt | connection puede ser null; no inferir desconexión; fechas ISO en America/Mexico_City, null = No disponible; reviewAt es revisión de credencial, no próxima sincronización |
| Seguridad | stopped, receiver, capabilities | stopped es corte local, false no prueba funcionamiento; receiver disabled = deshabilitado; orders/shipments = consulta de proyecciones, no permiso de cuenta real |
| KPIs | summary.orders, review, incomplete, logisticsReview | conteos globales independientes, no sumar revisiones con incompletas ni confundir órdenes con obligaciones |
| Obligaciones | summary.groups[].status, error, _count | agrupar por estado sumando todos los grupos; PENDING+LEASED = trabajo pendiente; DONE finalizadas, FAILED fallidas, STALE obsoletas, REVIEW requieren intervención; mostrar grupos no reconocidos explícitamente si decodificador los admite |
| Reentregas | summary.duplicates, oldestMs | reentregas separadas, no sumar a órdenes; oldestMs en ms o formato duración fiel, null sin antigüedad disponible |
| Cursores | summary.cursors[].mode, topic, updated, complete, gap, error | mostrar solo evidencia presente; updated es fecha de cursor, no próxima ejecución; complete = página completa, no cobertura completa; gap visible incluso si complete true; error histórico saneado |
| Servicios | services[].name, state | renew, consume, dispatch, sync, reconcile, missed; unknown = Desconocido, stopped = detenido por corte; no etiquetar activo ni usar falso heartbeat |
| Incidencias | alerts[] | mostrar stop, authorization, expiry, unavailable, gap, sync_error, failed, backlog; alertas derivadas de instantánea, no historial; conservar desconocidas si admitidas |

Estados de conexión: CONNECTED (ficticia vinculada), REFRESHING, UNCERTAIN, REAUTHORIZE, DISCONNECTED, REVOKED. No inferir vigencia por CONNECTED, ni hacer renew o reauth manual. No revelar secretos, tokens, cookies, valores cifrados, trazas ni datos personales. No inventar permisos, vendedor, horarios de tareas, duración de ejecución, historial de alertas, tiempos Unix o latidos de supervisor.

### Nulos y errores

- `summary=null`: diagnóstico reducido; conservar los campos superiores válidos; todos los conteos y cursores no disponibles, no cero. `capabilities=[]`: ninguna reportada, no suplir con defaults.
- `summary.groups=[]` con resumen válido: cero en estados ausentes; no confundir con resumen null. `cursors=[]`: sin registros, no garantizar sincronización. `alerts=[]`: sin alertas registradas, no garantizar salud. `connection=null`: sin información de conexión.
- 401: sesión requerida/inválida, enlace al login autorizado; 403: acceso denegado o ambiente; 503/504: indisponible/timeout, estado desconocido, reintento de lectura acotado. 400/404/405, fallo de red o contrato inválido: error diferenciado (404 ruta no es conexión ausente). Admitir respuesta sin JSON de error. No conservar cifras de otra identidad ni sustituir errores por ceros.
- Loading, refresh, contenido parcial, vacío válido, fallo: accesibles, foco apropiado, aria-busy/status; no mostrar estados contradictorios durante recarga. Botones táctiles >=44px, navegación teclado, contraste y texto legible. No agregar acciones de escritura: alta comercial, envío, marcado leído, retry de obligación, renew, dispatch, reset, corte/desbloqueo o sincronización manual prohibidos en v09. El botón reintentar solo consulta GET.

## Pruebas y evidencias

1. Reutilizar `lumaui102` para UI y `lumareg102` para regresión, sin nuevos proyectos. Seguir `guia-entorno-antigravity.md`, `scripts/frontend-testing.ps1` stop/build/start/seed/check/browser; perfiles normal, empty, exceptions y cut/resume desde consola autorizada cuando corresponda. No editar DB, no manipular concesiones ni modificar scripts para obtener un estado. Restaurar normal al finalizar y detener limpiamente ambos entornos. Mantener red, volúmenes e imágenes. Si Edge o pwsh no disponible, procedimiento previo autorizado y documentar limitación. URL TLS local 127.0.0.1:3447 según guía, sin alterar políticas TLS. Usar browser interno si es necesario.
2. Normal: verificar contra JSON efectivo del BFF 54 órdenes, 36 revisión, 1 incompleta, 55 DONE, trabajo pendiente 0, seis servicios unknown, alerta gap y cursores initial/missed cuando los datos del perfil coincidan. Si cambian datos, registrar valores reales y validar coherencia con BFF; no codificar números ni fechas. Empty: cero órdenes con resumen válido, conexión ficticia, cursores según respuesta efectiva. Exceptions: PENDING/FAILED y cursor incremental error, mantener gap; comparar contra BFF. No asumir que todas las variantes del prototipo pueden provocarse por semilla.
3. Probar 401 real por revocación autorizada, 403 real por host/perfil, cut/resume para 503 (o diagnóstico reducido si es la respuesta efectiva); comprobar status real y no inventarlo. No interceptar red para E2E. Para estados no reproducibles de manera segura (summary null, UNCERTAIN, REAUTHORIZE, connection null, errores 504/405, grupos múltiples, estados futuros), pruebas unitarias del decodificador/presentadores o componentes con datos sintéticos y señalar nivel de evidencia. No fingir que el fallo sintético fue real.
4. Probar conmutación de vistas, preservar conexión v06 y recorrido ficticio existente (incluyendo retorno OAuth, sin real), cancelar solicitudes viejas, refresh y ausencia de llamadas de escritura del monitor. Confirmar v07/v08, Inicio, Productos, Laboratorio y auth sin regresión. Validar 1920×1080, 1366×768, 820×1024, 390×844, 320×640, tema claro/oscuro y teclado. Diagnóstico de fuentes aisladas documentado en v08: no cambiar CSS global.
5. Build/typecheck/lint, baseline 410 pruebas + nuevas, 79 escenarios, conservar 10 migraciones. No repetir suites de estrés backend salvo necesidad justificada. No reportar pruebas no ejecutadas.

## Límites y entrega

Modificar únicamente vistas, componentes, helpers de presentación y pruebas frontend en `apps/web` y documentación UI. No modificar BFF, apps/api, contratos compartidos, Prisma, migraciones, OAuth, autenticación, Worker, Renew, infraestructura o servicios. No tocar v10. Sin credenciales reales, llamadas a ML, DNS, publicaciones, limpieza Docker, git reset/clean/push, commits o tags. Documentar bloqueos sin resolverlos unilateralmente.

Entregar `docs/ui-reference/v09-monitoreo-operativo/entrega-frontend/resumen.md` y capturas saneadas de normal, escritorio/portátil/tableta/móvil, oscuro, exceptions, empty, errores reales, reducido si reproducible, v06 y no regresión v07/v08. Detallar rutas, archivos, semántica, pruebas efectivas, limitaciones y estado final de entornos. Actualizar `docs/ui-reference/README.md`. ZIP `docs/ui-reference/intercambio/v09-monitoreo-operativo-entrega.zip` con referencias, documentación y capturas, sin secretos ni bases. Informar ruta absoluta y detenerse antes de v10.

## Verificación de esta referencia

HTML autónomo renderizado en Chromium mediante contenido local: comprobados 5 anchos (1920, 1366, 820, 390, 320), 11 escenarios, ausencia de scroll horizontal de página, seis estados desconocidos en normal, resumen no disponible en reducido, tema, cambio de vista y recarga simulada; sin errores JavaScript observados. No se ha ejecutado el software Lumaes Manager ni se ha consultado su BFF desde este prototipo. La captura PNG es del HTML, no de una implementación real.
