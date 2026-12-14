# Integración F09

evaluate recibe entre una y cincuenta órdenes externas únicas en forma de texto. El servidor ordena las claves y consulta sólo el ámbito autorizado. La ausencia de una sola orden aborta el conjunto con 404. Se seleccionan líneas activas ordenadas por identificador. Se conserva la revisión observada, el paquete y el estado de cada orden. Se distinguen orderCount, lineCount y unidades. No existe una relación uno a uno entre una orden, una conversación y una unidad.

La evaluación se realiza bajo petición. La recepción, reserva, procesamiento y proyección de F09 siguen intactos. En particular, ni la regla F09 ni la clasificación original de SalesLine cambian. Los pedidos sin líneas activas hacen que incomplete y review sean verdaderos. No deben interpretarse los subtotales como cobertura de toda la compra en ese caso. Las líneas canceladas pueden incluir grabado sin crear una autorización de contacto.

No agrupar paquetes automáticamente. Se pueden suministrar varias órdenes del mismo paquete, pero el resultado cubre sólo las solicitadas. No se garantiza que el paquete esté completo. El bloqueo del catálogo coordina las reglas, no detiene la ingestión F09. Volver a comprobar la revisión de la venta antes de cualquier utilización futura.
