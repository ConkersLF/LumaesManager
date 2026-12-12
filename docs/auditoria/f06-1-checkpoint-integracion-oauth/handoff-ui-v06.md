# Entrega para diseño UI/UX v06 · contrato observado

Commit local 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88. Etiqueta local verificada checkpoint-f06-integracion-oauth. Se probó el BFF Next.js del sitio ficticio http://web:3000. No hay pantalla implementada ni conexión comercial. La interfaz futura debe indicar siempre «Proveedor ficticio», «Integración real deshabilitada» y «Sin cuenta comercial vinculada», incluso con CONNECTED.

## Operaciones del navegador

| Método y ruta | Entrada | Éxito observado |
|---|---|---|
| GET /auth/mercadolibre/connection | Sin query ni cuerpo, con sesión | 200 y resumen |
| POST /auth/mercadolibre/start | Sin query. Content-Type text/plain, cuerpo literal start. El BFF exige Content-Length de hasta 200 bytes | 200 y objeto con url |
| POST /auth/mercadolibre/connection | Sin query, cabecera x-lumaes-action con valor disconnect. Se probó cuerpo textual disconnect. El manejador decide por la cabecera e ignora el cuerpo | 200 y resumen tras baja local |

Solo testing con simulación activa, F05_ENABLED=fixture, host web:3000 y recursos de testing. Las tres operaciones requieren la sesión administrativa F04 vigente, usuario activo y OWNER del negocio local. El navegador conserva lumaes_session HttpOnly y SameSite=Strict. Para POST, Origin debe coincidir con http://web:3000 y Sec-Fetch-Site ser same-origin cuando se envía. El BFF transmite la credencial de sesión y la acción interna, sin pasar Origin a la API. No invocar la API interna desde la futura pantalla.

## GET con custodia y sin fila

~~~json
{"status":"DISCONNECTED","reauthorize":false,"commercial":false}
~~~

Los tres campos son obligatorios en los resúmenes satisfactorios. El resto se omite sin fila. No confundir una respuesta 404 con esta respuesta. Cuando sí hay fila se incluyen los campos siguientes.

~~~json
{
  "status":"CONNECTED",
  "provider":"oauthfake",
  "environment":"testing",
  "seller":101,
  "authorizedAt":"2026-12-12T18:00:00.000Z",
  "renewedAt":null,
  "expiresAt":"2026-12-12T19:00:00.000Z",
  "reviewAt":"2026-12-12T18:58:00.000Z",
  "scope":"read",
  "error":null,
  "endedAt":null,
  "reauthorize":false,
  "commercial":false
}
~~~

Ejemplos ilustrativos. seller es entero, scope es texto, los indicadores son booleanos y los instantes son cadenas ISO 8601 UTC. renewedAt, endedAt y error admiten null. error contiene una categoría saneada. reviewAt representa la revisión calculada y no garantiza ejecución en ese instante. Tras la baja pueden conservarse fechas históricas de una autorización que ya no puede usarse.

## Inicio y retorno

~~~json
{"url":"http://oauthfake:8080/authorization?[consulta-omitida]"}
~~~

La respuesta tiene únicamente url como cadena. No incluye commercial. La consulta real lleva response_type, client_id, redirect_uri, state, code_challenge y code_challenge_method. El control inicial de ausencia absoluta falló en ambos perfiles. La [aclaración de cierre](resolucion-criterio-oauth.md) autoriza exclusivamente la navegación de inicio y el retorno del protocolo. Mantener state y S256. Prohibido copiar estos valores a resúmenes, errores, almacenamiento del navegador, logs o telemetría. Se verificaron no-store y no-referrer en el inicio y el retorno. El valor se omitió del ejemplo. El challenge público S256 es distinto del verificador privado. No guardar la URL en almacenamiento, telemetría, trazas ni mensajes de error. Solo navegar al origen y ruta fijos autorizados. No construir URL, state ni parámetros de retorno en la pantalla.

El callback GET /auth/mercadolibre/callback abre el documento de continuación. El POST del mismo origen revalida la sesión Strict y consume state una vez. Un 200 con status simulated no certifica persistencia. Consultar GET nuevamente. Sin overlay de custodia el receptor descarta el grant y el GET y el POST de conexión con sesión devolvieron 404 antes y después del intercambio. El inicio y el callback sí devolvieron 200. Mostrar «Custodia no disponible» y no indicar vinculación.

## Desvinculación

~~~json
{"status":"DISCONNECTED","provider":"oauthfake","environment":"testing","seller":101,"authorizedAt":"2026-12-12T18:00:00.000Z","renewedAt":null,"expiresAt":"2026-12-12T19:00:00.000Z","reviewAt":"2026-12-12T18:58:00.000Z","scope":"read","error":null,"endedAt":"2026-12-12T18:05:00.000Z","reauthorize":false,"commercial":false}
~~~

Se verificó que repetir la baja devuelve 200 y deja DISCONNECTED. La versión y la fecha de baja pueden cambiar. La acción borra sobres locales e invalida trabajo anterior. No comunica una revocación al proveedor. Sin fila, el código devuelve el resumen mínimo tras una baja sin operación.

## Estados y decisiones de presentación

| status | Interpretación y acción |
|---|---|
| DISCONNECTED | Sin autorización disponible. Ofrecer iniciar prueba si hay custodia |
| CONNECTED | Permiso ficticio almacenado. Permitir consultar o desvincular |
| REFRESH_REQUIRED | Revisión vencida, derivada al leer. Esperar al proceso |
| REFRESHING | Intento reservado. No enviar otro |
| REFRESH_UNCERTAIN | Resultado desconocido. Suspender y pedir reautorización |
| REAUTHORIZATION_REQUIRED | Revisar causa y autorizar de nuevo. invalid_grant no prueba revocación |
| REVOKED | Revocación explícita del emisor ficticio. Reautorizar si corresponde |
| DISABLED | Corregir configuración de cliente antes de otra autorización |
| ERROR | Bloqueo técnico, por ejemplo crypto. Revisión operativa |

reauthorize es true solo para REFRESH_UNCERTAIN, REAUTHORIZATION_REQUIRED y REVOKED. AUTHORIZATION_PENDING existe en Redis, sin exposición por GET. La pantalla puede indicar que espera el retorno, pero no inferir autorización por ese estado local. No existe una operación administrativa para reintentar refresh. Los estados se enumeran según el código y regresiones del servicio, sin atribuir una consulta HTTP a cada transición.

## Errores HTTP

Se observaron 401 en las tres operaciones sin sesión, 403 al omitir la acción de baja o iniciar con origen ajeno y 400 al iniciar con cuerpo inválido. Con sesión y sin custodia se observó 404 en ambas operaciones de conexión. En estos casos el BFF respondió sin cuerpo. No llamar a json() incondicionalmente. El código también prevé 403 por host, entorno u origen incompatible, 400 para formato de inicio incorrecto y 503 ante indisponibilidad. Un fallo de transporte requiere consultar el resumen antes de decidir otra acción. El usuario nunca debe ver trazas o credenciales.
