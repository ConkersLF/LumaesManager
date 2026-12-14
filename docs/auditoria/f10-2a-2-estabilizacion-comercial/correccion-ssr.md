# Respuesta antes de transmitir HTML

El detalle exclusivo devolvía 200 con contenido protegido. apps/web/proxy.ts decide sobre /pedidos/contrato y descendientes antes de que React transmita la página. Sin cookie mantiene la redirección previa. La sesión sigue verificándose en servidor. No se cambiaron componentes visuales.

scripts/frontend-check.cjs comprobó directamente en la red privada los siguientes pares con sesión en host fuera de ámbito y sin sesión en host válido.

| Ruta | Fuera de ámbito | Sin sesión |
|---|---|---|
| / | 200 | 307 |
| /pedidos | 200 | 307 |
| /integracion/mercadolibre?vista=monitoreo | 200 | 307 |
| /pedidos/contrato/[external] | 403 | 307 |
| /api/admin/sales | 403 | 401 |

Sin marcadores comerciales ni material de sesión en los diez cuerpos examinados. El BFF devolvió 404 para otro ámbito. Chromium validó el recorrido con 54 órdenes sintéticas. Conserva la autorización en cada handler. El proxy por sí solo no autentica. Resuelto en laboratorio, pendiente comprobar el host definitivo detrás del proxy de despliegue.
