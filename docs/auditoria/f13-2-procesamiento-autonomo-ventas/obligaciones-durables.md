# F13.2 · obligaciones durables

SalesNotice conserva huella, vendedor, conexión, generación, negocio, recurso, tema, estado, evento, recepción, intentos, owner, fecha de vencimiento o reintento, error y finalización. SalesReceipt vincula al proceso y versión. PostgreSQL permite reconstruir el conjunto pendiente aunque desaparezca un trabajo de Redis.

```text
PENDING → LEASED → DONE
             ├→ REVIEW
             └→ vencida → PENDING con espera o FAILED tras agotar presupuesto
```

El despacho no confirma una venta. Una concesión cerrada deja los datos donde están. Un cambio de generación modifica scope, por lo que las obligaciones antiguas requieren evaluación separada y no se transfieren automáticamente. Las referencias de mensajes están excluidas. Los intentos previos quedan rastreables por reserva y recibos.

