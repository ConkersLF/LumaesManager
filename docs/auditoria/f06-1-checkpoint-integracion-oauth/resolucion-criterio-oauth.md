# Resolución del criterio OAuth · F06.1

## Decisión

El criterio inicial de la sección 13 prohibía state en toda respuesta. El ensayo original detectó el parámetro dentro de url en POST /auth/mercadolibre/start y se aplazó la etiqueta. El propietario autorizó explícitamente su inclusión en esa URL generada por el servidor y la recepción de state y code en los mensajes de callback. Esta excepción no comprende resúmenes administrativos, errores, telemetría, registros ni almacenamiento persistente del navegador.

state correlaciona la solicitud con el retorno. El challenge S256 permite comprobar la posesión del verificador en el canje. Se mantuvieron ambos mecanismos. El servidor genera 32 bytes aleatorios para state, usa un TTL de 600 segundos, vincula la solicitud a sesión, usuario, generación, ambiente, aplicación, proveedor y redirect, y consume la reserva en Redis mediante Lua. La continuación vuelve a exigir la sesión Strict. Los tokens, secretos, verificador, cookies y sobres no se entregan en el JSON OAuth.

## Integridad y etiqueta

- Commit validado 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88.
- Árbol 1e7a93b62bffd4c74d45c3a585a3ede116d76d90.
- Etiqueta anotada local checkpoint-f06-integracion-oauth. Objeto c52bf0808abad7a2daf8263ea131f9e7e5952692.
- Sin cambios versionados ni modificaciones del índice. Clon independiente limpio en el mismo SHA. Se comprobó la ausencia previa de la etiqueta, el tipo del nuevo objeto y su destino exacto. F02 y F04 conservan sus objetos y destinos. No se creó otro commit ni se publicó nada.

## Verificaciones adicionales de cierre

Se comprobó la identidad de la imagen construida anteriormente desde ese árbol y la configuración de los laboratorios lumaf061q y lumaf061s. Redes internas, montajes aislados, cero puertos publicados, testing y ML_MODE deshabilitado. Se reactivaron únicamente servicios ficticios de estos laboratorios y se detuvieron al terminar. Sin migraciones nuevas ni cambios de código.

| Comprobación dirigida | Resultado |
|---|---|
| Inicio con y sin custodia | 401 sin sesión, 400 ante cuerpo inválido y 200 autenticado. Solo url, sin commercial ni material privado |
| Destino y parámetros | Origen y ruta exactos http://oauthfake:8080/authorization. Exclusivamente response_type, client_id, redirect_uri, state, code_challenge y code_challenge_method. S256 confirmado |
| Retorno | 303 al destino fijo, correlación correcta, callback 200 y segundo consumo 400 en los dos perfiles |
| Resumen | Con custodia 200 CONNECTED y commercial falso, sin state ni credenciales. Sin custodia 404 y cuerpo vacío |
| Aislamiento | Comprobaciones en memoria rechazaron modo real, ambiente productivo y sustitución de endpoint. Ninguna solicitud comercial |
| Confidencialidad | Sin coincidencias sensibles en cuerpos de error, resúmenes y registros comprobados. No se guardaron valores del protocolo en informes |
| Caché y referencias | no-store y no-referrer en inicio, emisor, redirección y callback. no-store en resumen. CSP en documento de continuación, sin reflejar los parámetros recibidos |

En Chromium privado con custodia se verificó el recorrido nativo, la retirada de la consulta de la URL de callback y la ausencia de parámetros de correlación y código en Referer observados. No se detectaron valores del flujo en localStorage o sessionStorage de los sitios ensayados. El primer sondeo intentó consultar Cache Storage, API no disponible en el contexto HTTP. Se repitió la comprobación con detección de capacidad. La política de caché se verificó en cabeceras. No se certificó el contenido de Cache Storage, el historial interno del navegador ni proxies o telemetría externos. No se identificó una deficiencia material en el alcance ensayado.

## Evidencia reutilizada y límites

Se conservaron los resultados históricos de 259 rutas, construcción independiente, siete migraciones y actualización, 190 pruebas, 79 escenarios, 100 ciclos de renovación y 300 ciclos BullMQ con 1200 trabajos. No se repitió esa batería. La cobertura anterior de carrera de callbacks, expiración, navegador ajeno, revocación y rotación sigue asociada al mismo árbol.

Esta etiqueta identifica una revisión para testing. Siguen bloqueados los usos comerciales hasta verificar aprobación, permisos, redirects, continuidad HTTPS entre subdominios, redacción de registros, custodia externa de claves y recuperación operativa. No se inició F07 ni UI v06. Se conserva el ZIP inicial con su observación histórica.
