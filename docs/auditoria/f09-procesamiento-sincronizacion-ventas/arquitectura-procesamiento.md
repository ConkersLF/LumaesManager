# Flujo interno

~~~mermaid
flowchart LR
 A[Contrato privado] --> B[SalesNotice en PostgreSQL]
 B --> C[Reserva y despacho]
 C --> D[BullMQ]
 D --> E[Consumidor con conexión fija]
 E --> F[Market F08]
 F --> G[Validar y proyectar]
 G --> H[Proyección, efecto y cierre SQL]
 I[Búsqueda o missed_feeds] --> B
~~~

El módulo se aloja junto al adaptador en API. Sales.contract compone el servicio para pruebas con Market, Prisma y reglas internas. No hay registro en el arranque. Se reutilizan las guardas F03, sesión F04, custodia y transporte F08, y los patrones de reserva F07. El worker de laboratorio conserva su cola y contrato LabJob. El consumidor F09 se crea explícitamente con Sales.worker. No se programa tráfico.
