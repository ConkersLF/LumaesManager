# Interfaces integradas

## v07 · Pedidos

En /pedidos se conservaron las fuentes contrato y Laboratorio. El formulario con identificador 9007199254740993123, estado paid y pago approved obtuvo una sola fila. Navegar a la página siguiente solicitó offset 10 y mantuvo total 54. En la comprobación de contrato se consultaron dos páginas de 50 y 4 sin repetir IDs, con igualdad de la primera página al repetir. Estado, pago, revisión, integridad y rango se filtran sobre la proyección. Se revisó el acceso Prisma con líneas activas en lote, sin solicitudes por cada orden desde la bandeja.

## v08 · Detalle

Se abrió el resultado desde la bandeja, se recargó y regresó con paid, approved e ID conservados. Acceso directo a /pedidos/contrato/9007199254740993123 con tres líneas, tres variantes, seis unidades, SKU, precio unitario textual 49.99, total 299.94, clasificación desconocida y de grabado, pago, paquete 801 y envío 91. La orden siguiente comparte paquete. Se confirmó otro pedido sin envío y calidad incompleta en 9007199254740993128. No se presupone ningún comprador. La muestra sin envío no acredita todas las variantes de respuesta logística incompleta de un proveedor real.

El segmento abc mostró identificador inválido sin consultar BFF. El ID 1 recibió 404 de API aunque el documento renderizado fue 200. El recorrido histórico /pedidos/demo-order-ship-overdue siguió disponible.

## v09 · Monitoreo

Se recorrieron ?vista=conexion y ?vista=monitoreo en /integracion/mercadolibre. Se verificaron diagnóstico de contrato, conexión ficticia, fechas de revisión y expiración, permisos de consulta, receptor disabled, servicios unknown, grupos y cursores initial y missed. Alerta gap visible pese a cursor completo. No hay señal de disponibilidad permanente ni acción comercial de reactivación. La suite cubrió valores reducidos, alertas, errores y conexión incierta.

## v10 · Inicio

La consulta completa dio 54 órdenes. En la ejecución del 13 de diciembre de 2026, Hoy envió desde el día 13 a las 06:00 UTC hasta el 14 a las 06:00 UTC y Últimos 7 días desde el 7 a las 06:00 UTC, ambos con 54 órdenes. Todo el período volvió a consultar sin parámetros. Un día personalizado de 2020 devolvió cero órdenes y el rango invertido no envió solicitudes. Los extremos se calculan dinámicamente en America/Mexico_City sobre observed, desde inclusivo y hasta exclusivo.

Ninguna de esas cuatro aplicaciones volvió a solicitar el diagnóstico global. Se observó una petición abortada al pasar rápidamente de Hoy a Últimos 7 días con latencia inducida en Chromium. El resultado final conservó el rango más reciente. Se encontraron tres accesos de contrato a bandeja y monitoreo. La pestaña histórica v03 permaneció disponible. Las pruebas incluyeron null, decimales textuales, respuestas malformadas y estados desconocidos sin convertirlos a cero.
