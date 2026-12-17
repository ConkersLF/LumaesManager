# F10.2B.2 · Recepción de avisos

[Notificaciones oficiales](https://developers.mercadolibre.com.mx/productos-recibe-notificaciones) establece el objetivo de HTTP 200 dentro de 500 ms. Publicación bloqueada. apps/api/src/inbox.ts requiere testing, origen autorizado e identidad ficticia, admite 4096 bytes, limita peticiones y persiste en FixtureInbox. No conectar ese endpoint directamente a Internet.

scripts/b2-trial.cjs implementa un contrato privado aparte. Valida host, POST y ruta exacta, JSON limitado, claves duplicadas de la envoltura plana, identificadores textuales y aplicación y vendedor ligados. Solo admite patrones cerrados de órdenes, pagos y mensajes con acciones created o read. El INSERT parametrizado bajo autocommit conserva cada obligación en hold. Conflictos de aplicación, vendedor, tópico, recurso, evento y acción incrementan duplicates. Sin identificador usa UUID local para evitar pérdida y exige reconciliación. Ningún dato del aviso constituye prueba de venta.

No hay dependencia de Redis para responder. Fallo de almacenamiento devuelve 503 y el proveedor puede reintentar. Conservar mensajes y pagos sin consultar sus recursos. Métricas de conteo, latencia y estado, sin cuerpos. La tabla del ensayo no es una migración comercial.

Antes de publicar validar esquemas reales incluidos variantes de acciones y fechas, contemplar cuarentena durable para variantes legítimas no reconocidas, verificar vinculaciones pendientes, límites por tráfico y tamaño, tiempos máximos, retención, alarmas, reintento y reconciliación mediante missed_feeds. El ensayo rechaza formatos desconocidos. Una identidad coincidente por sí sola no autentica al emisor.
