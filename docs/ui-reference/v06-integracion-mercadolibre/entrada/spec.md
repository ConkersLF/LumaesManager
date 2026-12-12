# v06 · Integración Mercado Libre — especificación de implementación

**Proyecto:** Lumaes Manager · UI/UX v06.  
**Ruta propuesta:** `/integracion/mercadolibre` (ajustable al enrutamiento existente, sin crear alias innecesarios).  
**Referencia técnica:** `docs/auditoria/f06-1-checkpoint-integracion-oauth/handoff-ui-v06.md` y `resolucion-criterio-oauth.md` de la entrega de cierre.  
**Base validada en testing:** `checkpoint-f06-integracion-oauth`, commit `5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88`.  
**Precedencia:** contrato verificado y políticas de seguridad > esta especificación > `referencia.html` > `referencia.png`. En caso de contradicción, detener la operación afectada, conservar guardas y documentar. La maqueta es autónoma, ilustrativa, sin red ni persistencia.

## 1. Alcance y restricciones

Crear una vista administrativa de consulta y gestión de **autorizaciones ficticias**, aprovechando los endpoints BFF implementados en F05/F06. No es una habilitación comercial. En cualquier estado, incluido CONNECTED, mostrar de forma inequívoca «Proveedor ficticio», «Integración real deshabilitada» y «Sin cuenta comercial vinculada». Mantener identidad visual, navegación y temas de v01–v05 y autenticación F04.

Modificar únicamente `apps/web/` y la documentación de esta iteración. Excepción controlada: incorporar el acceso a la nueva pantalla en la navegación compartida, sin modificar el comportamiento de otras rutas. No cambiar API interna, contratos compartidos, Prisma, PostgreSQL, Redis, Worker, renew, WireMock, oauthfake, Docker, OAuth, cookies, callback, DNS, proxies ni infraestructura. No crear una ruta BFF alternativa para eludir guardas. No usar datos ficticios de la maqueta como fallback productivo. No aplicar migraciones, actualizar el entorno habitual, crear un administrador real, contactar Mercado Libre, enviar mensajes ni crear commits o etiquetas.

## 2. Disponibilidad y navegación

El contrato observado se limita a testing con simulación activa, F05_ENABLED=fixture, host `web:3000` y recursos aislados. Se requiere sesión F04 vigente, usuario activo y rol OWNER del negocio local. Inspeccionar las capacidades de servidor existentes y reutilizarlas; no derivar autorización de estado visual ni únicamente de una variable cliente. Mostrar el acceso funcional solo en el perfil compatible, sin habilitarlo en development o producción. Una URL directa incompatible debe quedar bloqueada en servidor mediante el patrón vigente de F03/F04. Si falta la información necesaria para determinar el perfil sin ampliar backend/contratos, conservar la opción no disponible o no mostrarla y registrar el bloqueo; no ampliar guardas. No asumir que el host interno es accesible desde el navegador habitual. Verificar en el runner aislado que `web:3000` y `oauthfake:8080` sean accesibles según el flujo probado por Codex. No cambiar las URLs, el host, el callback ni el origen de solicitudes para facilitar pruebas desde la máquina habitual.

Añadir Integración Mercado Libre en el grupo Sistema, antes de Laboratorio, con icono de vínculo, nombre completo accesible y marca de selección. En móvil usar etiqueta corta Integración y conservar los accesos actuales, incluido cierre de sesión y tema. Si la navegación inferior existente requiere un patrón «Más» para evitar saturación, reutilizarlo sin ocultar ninguna función. La maqueta ilustra cinco destinos y no implementa navegación a otras páginas. No introducir rutas de Plantillas, Facturación o similares. Preservar Inicio, Pedidos, Detalle, Productos, Laboratorio, login y logout.

## 3. Distribución y estilo

- Encabezado: título y descripción breve, etiqueta de entorno. Aviso persistente de las tres condiciones ficticias, incluso en errores, sin confundirlo con una alerta comercial.
- Tarjeta principal: estado textual con color secundario y punto/ícono; descripción contextual; acción principal según estado, actualización de consulta y desvinculación cuando corresponda. La acción Actualizar estado es exclusivamente GET, nunca refresh de credenciales.
- Dos tarjetas: Cuenta vinculada (seller, provider, environment, scope) y Estado de autorización (authorizedAt, renewedAt, expiresAt, reviewAt, endedAt). Cuando no hay fila mostrar ausencia sin rellenar datos. Cuando endedAt existe o la conexión está desvinculada con fila, identificar valores históricos, no mostrar una revisión futura como operación programada; no presentar fechas como prueba de vigencia. Fechas legibles, zona explícita, nulos diferenciados de ausencia. `reviewAt` es una revisión calculada, no una promesa de ejecución. No inventar expiración, tiempo restante ni permisos; si se añade una cuenta regresiva, debe ser exclusivamente derivada de datos válidos y nunca cambiar el estado reportado.
- Capacidades: OAuth/PKCE y custodia/renovación de prueba, notificaciones/ventas pendientes, mensajería real deshabilitada, facturación pendiente. Distinguir capacidades implementadas de permisos reportados. Sin custodia o sin consulta válida, indicar que la disponibilidad no está confirmada; no afirmar que el servicio está sano por un único GET. El permiso sintético `read` no equivale a una capacidad comercial.
- Diagnóstico plegado inicialmente: último resultado de consulta, estado conocido y categoría saneada mediante lista permitida o mensaje genérico. No exponer datos sin validar, IDs de intentos, JSON crudo, trazas, URL de autorización, state, código, verifier, challenge, claves ni tokens. No inventar actividad histórica, salud del Worker, porcentaje de disponibilidad, renovación manual o botones para cambiar el modo real.

Mantener tokens visuales existentes, fondo neutro, acento teal y naranja de identidad, tipografía y espaciados compactos. Usar tarjetas de borde discreto, sin adornos excesivos. Tema claro, oscuro y sistema usando el mecanismo compartido. Dos columnas amplias en escritorio (>=1024 si caben); una columna en tableta/móvil; evitar scroll horizontal a 320 px. Priorizar estado y acciones antes de detalles; con 390×844 el estado principal debe ser visible y no quedar bajo navegación fija. Controles táctiles de al menos 44 px cuando sea viable, foco visible, contraste, etiquetas accesibles, estados con texto además de color, diálogo nativo o patrón accesible con foco inicial en Cancelar, retorno de foco al disparador, Escape y cierre seguro. Respetar reduced motion.

## 4. Contrato HTTP obligatorio

Usar el BFF Next.js existente, solicitudes same-origin, sin llamar a API interna. Mantener cookies F04 gestionadas por el navegador y protecciones de servidor. No copiar credenciales ni construir encabezados de identidad. No añadir query arbitraria, negocio o vendedor seleccionable.

| Acción | Método y ruta | Entrada y salida |
|---|---|---|
| Consultar | GET `/auth/mercadolibre/connection` | Sin cuerpo ni query; 200 resumen; no cachear |
| Iniciar | POST `/auth/mercadolibre/start` | `Content-Type: text/plain`, cuerpo literal `start`, sin query; BFF exige Content-Length hasta 200 bytes, dejar al navegador gestionar la cabecera; 200 objeto con única propiedad `url` |
| Desvincular | POST `/auth/mercadolibre/connection` | `x-lumaes-action: disconnect`, cuerpo textual `disconnect`, sin query; el manejador decide por cabecera, no por cuerpo; 200 resumen |

En POST el Origin real debe coincidir con `http://web:3000`, Sec-Fetch-Site same-origin cuando se envíe. No fabricar Origin ni Sec-Fetch-Site. No forzar Content-Length manualmente. Mantener el comportamiento autenticado y CSRF existente. Los errores observados pueden venir **sin cuerpo**; no invocar json() incondicionalmente. Sin custodia: GET y POST de conexión devuelven 404 en perfil compatible, aunque start/callback puedan tener éxito con receptor que descarta grant. No ofrecer autorización desde v06 en ese caso, ni inferir persistencia. Si la ruta no está disponible por otra razón, distinguir acceso incompatible de falta de overlay cuando la configuración conocida lo permita.

Ejemplo mínimo válido (sin fila):
```json
{"status":"DISCONNECTED","reauthorize":false,"commercial":false}
```
Ejemplo ilustrativo con fila:
```json
{"status":"CONNECTED","provider":"oauthfake","environment":"testing","seller":101,"authorizedAt":"2026-12-12T18:00:00.000Z","renewedAt":null,"expiresAt":"2026-12-12T19:00:00.000Z","reviewAt":"2026-12-12T18:58:00.000Z","scope":"read","error":null,"endedAt":null,"reauthorize":false,"commercial":false}
```
Campos obligatorios en todo resumen 200: status, reauthorize (boolean), commercial (boolean, debe ser false). Otros campos se omiten sin fila. seller entero, scope texto, fechas ISO 8601 UTC; renewedAt, endedAt y error admiten null. No convertir tipos por conveniencia ni inventar datos. Validar forma y combinaciones; estados o respuestas desconocidos, datos inválidos, commercial distinto de false o naturaleza incompatible: bloquear acciones y mostrar estado no verificable; no representar cuenta conectada. Reutilizar tipos existentes o adaptador local limitado a web sin cambiar paquetes compartidos. No analizar/mostrar payload privado no esperado.

## 5. Estado y acciones

| Estado reportado | Texto visible y acción permitida |
|---|---|
| DISCONNECTED | Sin cuenta vinculada; autorizar prueba solo con custodia confirmada; fila histórica no equivale a cuenta activa |
| CONNECTED | Cuenta de prueba vinculada; consultar y desvincular localmente |
| REFRESH_REQUIRED | Renovación pendiente; esperar proceso automático; consultar, y desvincular si corresponde |
| REFRESHING | Renovando credenciales; no lanzar otro intento; consultar; desvincular solo si la operación sigue autorizada y advierte que invalida trabajos previos |
| REFRESH_UNCERTAIN | Renovación incierta; no reintentar refresh; reautorizar si reauthorize=true, o desvincular |
| REAUTHORIZATION_REQUIRED | Requiere nueva autorización; reautorizar si reauthorize=true, o desvincular; invalid_grant no es prueba de revocación |
| REVOKED | Revocada en simulación; reautorizar si reauthorize=true, o baja local de datos restantes |
| DISABLED | Configuración debe corregirse; no autorizar; consultar y baja local si autorizada y existe fila |
| ERROR | Requiere atención técnica; no ofrecer autorización por defecto; consultar y baja local si autorizada y existe fila |

`reauthorize=true` solo para REFRESH_UNCERTAIN, REAUTHORIZATION_REQUIRED, REVOKED. No crear estados servidor ficticios. `AUTHORIZATION_PENDING` no se expone: una espera local tras iniciar es solo estado visual y nunca una autorización confirmada. Distinguir carga inicial, resumen mínimo, baja con histórico, 401, 403, 404 sin overlay, 503, error de transporte, HTTP inesperado, respuesta malformada y estado no reconocido. 401: reutilizar patrón de sesión expirada y redirección segura al login; 403: no insistir ni sugerir cambios de seguridad; 404: no custodia si perfil conocido; 503/transporte: consultar nuevamente, no repetir POST automáticamente. En error de actualización conservar como máximo datos explícitamente marcados como última consulta no vigente y bloquear acciones hasta GET válido; preferible ocultar datos obsoletos. En pérdida de sesión limpiar datos de la vista. Si se usa sondeo automático de solo lectura, limitarlo y suspenderlo cuando la pestaña no está visible; no añadirlo si no es necesario. La referencia usa actualización manual.

## 6. Flujo de autorización

Reutilizar exclusivamente el inicio F05 y la continuación existente. El servidor devuelve `{"url":"http://oauthfake:8080/authorization?[consulta-omitida]"}`. En 200 validar URL en memoria: esquema, origen y ruta fijos del perfil de prueba `http://oauthfake:8080/authorization`; sin usuario/contraseña, destino alternativo ni fragmentos. Conservar la consulta tal como la entrega el servidor, no construir, alterar, copiar o mostrar state, challenge, redirect_uri ni otros parámetros. No incluir en logs, almacenamiento web, telemetría, errores o enlaces visibles. Usar navegación directa al destino validado, no reescribirlo ni abrir ventanas que expongan URLs. Respetar `no-store` y `no-referrer` observados en flujo; no agregar recursos de seguimiento. No guardar respuesta de inicio. Bloquear doble clic y operaciones POST concurrentes mientras esté pendiente la solicitud local. No permitir navegación automática por respuestas inválidas. La respuesta de inicio no incluye commercial y eso es esperado.

El callback GET y POST existentes permanecen intactos. Un 200 con status simulated no certifica persistencia. Al regresar a la pantalla o recuperar foco, consultar GET nuevamente; si el callback no proporciona retorno a la vista, conservar el documento existente y permitir volver manualmente usando la navegación habitual, sin alterar el callback ni asumir una redirección inexistente. Únicamente GET válido con status CONNECTED permite mostrar cuenta de prueba vinculada. Si se pierde la respuesta de inicio o retorno, consultar estado y explicar la necesidad eventual de una nueva autorización deliberada; nunca repetir una solicitud automáticamente. No desactivar SameSite Strict ni ampliar dominio de cookie. Pruebas reales de navegador únicamente con los orígenes ficticios existentes en red aislada.

## 7. Desvinculación local

Solicitar confirmación explícita: «Se eliminarán las credenciales locales y se invalidarán renovaciones anteriores. Esta acción no revoca la autorización en el proveedor». Cancelación (incluido Escape) no genera POST. Confirmación envía una sola solicitud con la cabecera requerida; durante la operación bloquear doble envío y otras mutaciones. Si hay éxito, validar resumen y volver a consultar cuando sea necesario. Tras baja con datos históricos mostrar fechas como tales y no mostrar una cuenta conectada. Ante error de transporte, consultar antes de ofrecer otra acción; no prometer que no hubo cambios ni repetir POST automáticamente. No existe revocación remota ni renovación manual.

## 8. Criterios de aceptación (12)

| ID | Evidencia obligatoria |
|---|---|
| AC01 | Ruta y acceso de navegación compatibles con F03/F04 y perfil fixture de testing; acceso directo incompatible denegado; no exposición comercial. |
| AC02 | Identidad, navegación, temas, logout y otras rutas preservados; tres avisos ficticios visibles en todos los estados. |
| AC03 | GET real por BFF, resumen mínimo y con fila interpretados correctamente, sin datos hardcodeados en producción. |
| AC04 | Nueve estados del contrato, reauthorize, histórico, nulos y reviewAt representados correctamente, sin inventar estados de servidor. |
| AC05 | Inicio POST con formato exacto, destino fijo validado, sin parámetros construidos o expuestos; rechazo de origen/ruta maliciosos. |
| AC06 | Retorno real ficticio en navegador sin debilitar guardas; solo GET posterior confirma custodia; 404 sin overlay no equivale a desconectado. |
| AC07 | Baja con confirmación, cancelación sin solicitud, cabecera correcta, protección doble clic, manejo de histórico, sin revocación remota. |
| AC08 | 401/403/404/503, respuestas sin cuerpo, transporte incierto, inválidas, desconocidas y commercial inesperado bloquean mutaciones; retry de GET únicamente. |
| AC09 | Sin filtraciones de credenciales, state, códigos, URLs sensibles, verifier, cookies ni claves en UI, almacenamiento, logs o capturas; no historial inventado ni botones sin backend. |
| AC10 | Escritorio 1920×1080, 1366×768, tableta 820×1024, móvil 390×844 y 320 px, tema oscuro, teclado, foco, contraste, sin overflow ni solapamientos. |
| AC11 | Build, typecheck, lint, 190 pruebas anteriores y 79 escenarios comerciales, más pruebas nuevas de presentación, contrato y seguridad; documentar resultados efectivos. |
| AC12 | Entrega ZIP según README, evidencias saneadas, diferencias y bloqueos, sin modificaciones fuera del alcance ni del entorno habitual. |

## 9. Pruebas y evidencias

En proyectos Docker nuevos y aislados, recursos ficticios, sin puertos públicos ni reutilización del entorno habitual; no modificar Docker para esta iteración. Ejecutar las validaciones que permita la infraestructura aprobada, sin relajar guardas. Verificar integraciones reales **solo con BFF y proveedor ficticio** para resumen, inicio/retorno y baja; usar interceptación únicamente para estados de difícil reproducción o fallos controlados, documentando explícitamente cuáles son pruebas interceptadas y cuáles son de extremo a extremo. No simular una persistencia exitosa como evidencia de persistencia real. No forzar renovaciones o borrar datos habituales para capturar estados. Añadir pruebas de contrato y acciones: mínimos, fila, histórico, fechas, unknown, commercial=true, errores sin cuerpo, URL maliciosa, double click, cancelación, fallo de transporte y reconsulta. Verificar navegador ajeno/sesión revocada si el recorrido existente lo permite, sin modificar callback. Si las pruebas previas requieren recursos no aislados, detenerlas y registrar bloqueo.

Capturas reales originales: escritorio 1920×1080 conectado, portátil 1366×768, tableta 820×1024, móvil 390×844; oscuro escritorio y móvil; desconectado; baja histórica; sin custodia; renovación incierta; confirmación de baja; error recuperable; inicio/retorno sin URLs ni parámetros visibles; regresión de Inicio, Pedidos, Productos y Laboratorio. Capturar solo estados obtenidos con datos sintéticos; indicar si un estado fue interceptado. No fotografiar barra de dirección durante OAuth, encabezados/cookies ni datos sensibles. Guardar originales en `entrega-frontend/capturas/`.

## 10. Entrega y pendientes

Seguir `docs/ui-reference/README.md`. `entrega-frontend/resumen.md` debe incluir archivos modificados, ruta real, decisiones, diferencias, resultados por AC, capturas relativas, pruebas nuevas/previas, evidencia del perfil de custodia con y sin overlay, qué se interceptó y qué fue real en testing, límites y pendientes. Actualizar solo índice del README, sin modificar versiones anteriores. ZIP `docs/ui-reference/intercambio/v06-integracion-mercadolibre-entrega.zip` contiene exactamente README, entrada de esta versión y entrega-frontend de esta versión. No incluir código ajeno, secretos, bases ni configuraciones privadas.

Pendiente fuera del alcance: modelo comercial, adaptador comercial, callback HTTPS entre subdominios, gestión de claves productivas, validación DevCenter y permisos reales, recuperación de respaldos/failover, MFA, notificaciones F07, ventas F08/F09, monitoreo, mensajería real, consulta de eventos de auditoría, renovación manual, revocación remota, facturación. Si algún requisito visual requiere nuevas capacidades, declararlo pendiente de backend y no inventarlo. No avanzar a F07 sin autorización.
