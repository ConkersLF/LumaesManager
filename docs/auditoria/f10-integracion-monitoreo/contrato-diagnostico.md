# GET /admin/integration

Disponible únicamente en Gateway privado de manager por HTTPS sin parámetros. Requiere cookie host-only de una sesión F04 de propietario activa en el negocio. Se valida la generación para acceder a estadísticas de ventas. La implementación no está montada en el BFF habitual.

200 devuelve commercial=false, environment=testing, automationAllowed=false, mode, stopped, capabilities, receiver, connection, services y alerts. connection puede ser null o incluir status, expiresAt, reviewAt y renewedAt, esta última nullable. Si no está CONNECTED se reduce la respuesta y capabilities queda vacío. Diferenciar DISCONNECTED, REFRESHING, UNCERTAIN, REAUTHORIZE y REVOKED. No inferir autorización por éxito HTTP.

Con conexión válida, groups contiene status, error nullable y _count. Sumar _count para filas únicas y duplicates para reentregas. Separar PENDING, LEASED, DONE, FAILED, STALE y REVIEW. orders, incomplete, review y logisticsReview son recuentos. oldestMs es null sin espera. cursors incluye mode, topic, updated, complete, gap y error. services se indexa por tarea con ok, at y next en milisegundos Unix. alerts se indexa por categoría con severity, at y count. receiver describe permiso del canal privado, no disponibilidad pública.

401 sin sesión válida, 403 host o transporte no permitido, 404 ruta desconocida, 405 método y 503 dependencia o ámbito no disponible. No devolver ni conservar trazas. Ver [ejemplos](handoff-ui-v07.md).
