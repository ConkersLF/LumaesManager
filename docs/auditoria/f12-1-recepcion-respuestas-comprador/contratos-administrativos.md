# F12.1 · contratos administrativos

POST /api/admin/catalog a través del BFF de mismo origen. En Fastify se reutiliza /admin/catalog. Cuerpo JSON hasta 4096 bytes. Sesión F04 de propietario, testing privado, gate SNAPSHOT, conexión, generación y permisos de lectura, órdenes y mensajes verificados en servidor. Tipos ReplyPageQuery, ReplyState y ReplyPage de @lumaes/contracts.

```json
{"op":"replyPage","sale":"9007199254740993123","page":1,"size":10}
{"op":"replyPage","conversation":"fixture-chat-81","provenance":true}
{"op":"replyPage","request":"00000000-0000-4000-8000-000000000001"}
{"op":"replyPage","state":"AMBIGUOUS"}
{"op":"replyPage","state":"UNMATCHED"}
{"op":"replyPage","notice":"00000000-0000-4000-8000-000000000002"}
```

Cada línea es una petición independiente. page inicia en uno y size por defecto 20, máximo 50. La lista proyecta una fuente por identidad o aviso pendiente, dando prioridad a conflicto. provenance=true muestra las fuentes individuales. Los filtros se aplican a la proyección elegida. state filtra estado registrado. Ante cancelación posterior se expone BLOCKED como estado actual y recorded como estado de la observación. notice devuelve hasta los 50 eventos más recientes de esa fuente. La lista se ordena por observación descendente y referencia.

Respuesta 200 con rows, total, page, size, source=contract, commercial=false, automationAllowed=false, complete=false y requiresReview=true. Cada fila contiene referencias, fechas, procedencia, indicadores de duplicado y metadatos del mensaje cuando corresponda. No hay texto, cookies ni identidad del comprador. Errores 400 parámetros o identidad inyectada, 401 sesión, 403 permisos, 404 aviso ausente o ajeno, 413 tamaño, 503 indisponibilidad. Ninguna operación marca leído, transmite o modifica instrucciones.
