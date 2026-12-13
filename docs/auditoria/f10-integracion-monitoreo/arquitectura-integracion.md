# Composición operativa privada

~~~mermaid
flowchart LR
 A[Manager de prueba] --> B[Gateway y sesión F04]
 B --> C[Market y política]
 C --> D[TLS local y proveedor de contrato]
 E[Proxy de prueba mTLS] --> B
 B --> F[SalesNotice en PostgreSQL]
 F --> G[Despacho y BullMQ]
 G --> H[Consumidor]
 H --> C
 H --> I[Proyección y efecto SQL]
 J[Calendario y renew] --> C
 J --> F
~~~

Market conserva PKCE, S256, cifrado, versiones y ámbito de F08. Sales mantiene outbox, normalización, efectos y cursores F09. Operations compone las tareas por conexión. Gateway es un manejador HTTPS que debe montarse explícitamente. No se enlaza a los puertos normales ni se expone en el BFF. scripts/monitor.cjs es la composición de ensayo.

El ciclo de vida es manual y cerrado. El operador de contrato aprovisiona por separado la concesión inicial, la identidad de conexión tras el consentimiento y los permisos de operación. El conjunto anterior a F10 conserva su transporte de memoria sin facultad de abrir sockets.
