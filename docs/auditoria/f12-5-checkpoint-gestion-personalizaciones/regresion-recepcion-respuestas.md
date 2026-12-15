# F12.5 · regresion recepcion respuestas

BuyerReply distingue identidades por tenant y external. ReplySource asocia el aviso, generación, orden, paquete y solicitud. ReplyAudit conserva eventos sin texto. Se revisaron en client.ts y network.ts la fijación y exigencia de mark_as_read=false.

F121 incluye mensajes previos y posteriores a solicitudes, eventos fuera de orden, contenido idéntico con ids distintos, notificaciones repetidas, paquetes parciales y compartidos, ambigüedad, cambios de venta, metadatos y recuperación tras indisponibilidad o interrupción. La prueba E vuelve a ejecutar 100 pares concurrentes con 200 avisos. Se comprueba id canónico y evidencia de reentrega por separado. La lectura privada no acredita una integración autónoma con Mercado Libre.

