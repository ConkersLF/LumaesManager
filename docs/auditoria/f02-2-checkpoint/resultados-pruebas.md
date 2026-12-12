# Resultados efectivos del checkpoint

Todas las cifras se refieren al clon del commit 2a1863d261360fdf609d1916e07ce0cdf5bab7a9. Los resultados históricos no se suman a esta ejecución.

| Puerta | Evidencia observada |
|---|---|
| Instalación desde Dockerfile sin caché de capas de aplicación | pnpm install --frozen-lockfile --strict-peer-dependencies. Lockfile vigente. 422 paquetes descargados y añadidos |
| Versiones | Node v24.22.3, pnpm 10.34.9, Prisma Client 7.10.1 generado |
| Compilación | Completaron config, contracts, shared, database, api, worker y web |
| Postgres 18 vacío | Cinco migraciones aplicadas. Consulta posterior de _prisma_migrations con finalización y sin reversión devolvió 5 |
| Seed ficticio | Código de salida 0 |
| Typecheck y ESLint | Ambos finalizaron con código 0 |
| Vitest 4.1.12 | 53/53 en 11 archivos, 2.26 s |
| WireMock | 79 PASS y 79 identificadores únicos, coincidentes con el catálogo registrado |

## Desglose de Vitest

Web: product-rules 3, order-filters 4, rule-validation 4, format 8, demo-data 6, lab-workbench 3, dashboard 3 y lab-client 8. API: read-job 4, incluida la barrera de concurrencia. Base: foundation 5. Integración: diagnostics 5.

## Disponibilidad HTTP

| Ruta | HTTP | Caracteres de respuesta |
|---|---:|---:|
| / | 200 | 38,229 |
| /pedidos | 200 | 69,610 |
| /productos | 200 | 68,727 |
| /laboratorio | 200 | 40,468 |

## BullMQ

Cada PASS del guion exige los cuatro trabajos del ciclo y sus resultados. Se comprobaron índices únicos y completos por instancia y códigos de salida. La combinación esperada es ok/completed/1, retry/completed/2, fail/failed/3 y venta completed con status standard y personalization [false]. El estado failed deliberado es un éxito de la prueba de agotamiento.

| Modalidad | Ciclos | ok | retry | fail | venta | Trabajos |
|---|---:|---:|---:|---:|---:|---:|
| Frío, cuatro series de 25 | 100 | 100 | 100 | 100 | 100 | 400 |
| Continuo | 100 | 100 | 100 | 100 | 100 | 400 |
| Concurrente, diez lotes de diez | 100 | 100 | 100 | 100 | 100 | 400 |
| Total | 300 | 300 | 300 | 300 | 300 | 1,200 |

Frío recrea los procesos Node de API y worker y la cola por ciclo. No reinicia bases o contenedores de almacenamiento por ciclo. En continuo se reutiliza el par de procesos. Cada trabajo se cuenta una vez, independientemente de intentos y consultas.

## Evidencia saneada de escenarios ejecutados

~~~text
PASS A
PASS B
PASS B10
PASS C
PASS D
PASS E
PASS F
PASS G
PASS H
PASS I
PASS J
PASS sale-pending
PASS sale-cancelled
PASS sale-pending-paid
PASS sale-paid-cancelled
PASS sale-missing
PASS sale-incomplete
PASS sale-pack
PASS sale-simultaneous
PASS chat-blocked
PASS chat-window
PASS chat-reason
PASS chat-permission
PASS chat-silence
PASS chat-prior
PASS chat-image
PASS chat-attachment
PASS chat-empty
PASS chat-closed
PASS accepted-lost
PASS not-accepted
PASS event-duplicate
PASS event-reordered
PASS event-delayed
PASS event-lost
PASS event-incomplete
PASS event-missing
PASS event-parallel
PASS event-replay
PASS event-message
PASS event-listing
PASS event-shipment
PASS ship-pending
PASS ship-ready
PASS ship-shipped
PASS ship-cancelled
PASS ship-near
PASS ship-overdue
PASS ship-changed
PASS ship-unavailable
PASS auth-valid
PASS auth-expired
PASS auth-refresh
PASS auth-invalid-refresh
PASS auth-invalid-credentials
PASS auth-forbidden
PASS auth-refresh-error
PASS auth-revoked
PASS fault-400
PASS fault-401
PASS fault-403
PASS fault-404
PASS fault-409
PASS fault-429
PASS fault-500
PASS fault-502
PASS fault-503
PASS fault-504
PASS fault-timeout
PASS fault-disconnect
PASS fault-invalid-json
PASS fault-incomplete
PASS fault-latency
PASS fault-temporary
PASS auto-mixto
PASS guias-mixtas
PASS sin-grabado
PASS guia-ausente
PASS guia-rechazada
~~~

Los seis procesos de ciclos devolvieron código cero. La verificación textual del total Vitest requirió retirar códigos de color ANSI en memoria. No se repitieron pruebas ni se cambiaron resultados.
