# Evidencia de pruebas F03

## Secuencia de validación

1. La primera imagen recuperó dependencias con lockfile congelado y comprobación estricta de pares. Se verificaron 25 señuelos ausentes de la imagen. La primera corrida Vitest dio 78 éxitos y un caso fallido, además de un error de carga de suite. Una prueba compilada en dist intentaba importar Vitest desde CommonJS y un fixture antiguo habilitaba el laboratorio solo con APP_ENV. El catálogo inicial pasó 79 escenarios.
2. Se ubicaron las pruebas de config en test/, fuera del código compilado, se actualizaron los datos de prueba sin suprimir casos y se añadieron comprobaciones del BFF. El segundo árbol limpio pasó 83 pruebas y 79 escenarios.
3. Se preservaron finales de línea del proyecto y se reconstruyó una tercera imagen con proyecto, almacenamiento y red propios. El build utilizó la capa de dependencias congeladas ya instalada. Nueva ejecución completa de los siete paquetes y aplicaciones, generación Prisma, cinco migraciones, seed, typecheck, lint, pruebas y simulador. No se acumulan éxitos de las tres ejecuciones.

## Resultado final

Node 24.22.3, pnpm 10.34.9, Prisma Client 7.10.1. Vitest aprobó 83 casos en 13 archivos en 2.39 s. El catálogo de simulación produjo 79 identificadores PASS únicos y coincidentes con catalog.json. Las 53 pruebas existentes incluyen las cuatro de lectura consistente de BullMQ. Los 300 ciclos históricos no se repitieron en esta fase.

| Control nuevo | Resultado |
|---|---|
| packages/config/test/policy.test.ts | 26 casos. Desarrollo, testing, producción sin operaciones, modos y claves inválidos, mezcla de ambientes, destinos ajenos, adapter, laboratorio, reset, monitoreo, escrituras, credenciales y trabajos de otro ámbito |
| apps/web/lib/isolation.test.ts | 4 casos. Rechazo de producción, monitoreo, automatización y base no autorizada. El reset bloqueado no invocó fetch |
| scripts/check-dockerignore.mjs | Prueba independiente de Vitest, 28 rutas señuelo ausentes y 10 presentes |
| Configuración base | Renderizado válido de Compose para desarrollo y testing sin simulación. Validación del lanzador testing en carpeta desechable. Suite en desarrollo y sobreescritura de modo por proceso rechazadas |
| Adaptador aislado | Una operación ficticia con transporte inyectado y red deshabilitada. Origen fijo y redirect error. Cinco configuraciones denegadas antes del transporte, incluidas URL engañosa y variable extra |

## Evidencia de servicio

Se comprobaron los seis servicios saludables en lumaf03c79_private. Se inspeccionaron montajes de solo lectura desde la copia final y volúmenes exclusivos lumaf03c79_testpg y lumaf03c79_testredis, sin enlaces de puertos. Consulta interna de estado de Prisma: lumaes_test, cinco migraciones finalizadas sin reversión.

En Next, los cinco recorridos devolvieron HTTP 200 con contenido y sin la señal de página inexistente. Se verificaron listado BFF, detalle de una orden de demostración, reglas y resumen. El escenario B devolvió 201. La eliminación del inspector por corrida y el reset global devolvieron 200 en el entorno desechable, después de los escenarios.

En la segunda imagen se arrancó Next con producción deshabilitada y red Docker none. Las nueve combinaciones de método y ruta BFF devolvieron 404. Las páginas de Next usaron notFound mediante streaming: HTTP 200 con señal NEXT_HTTP_ERROR_FALLBACK;404. No equiparar este comportamiento a un HTTP 404 en el borde. En otros dos contenedores sin red se forzó producción con WireMock y API y worker terminaron con error de simulación prohibida.

## Registro saneado de respuestas y escenarios

~~~text
Testing
/api/lab/orders 200
/api/lab/orders/demo-order-ship-overdue 200
/api/lab/listing-rules 200
/api/lab/summary 200
/ 200
/pedidos 200
/pedidos/demo-order-ship-overdue 200
/productos 200
/laboratorio 200
/api/lab/runs 201
/api/lab/reset 200
/api/lab/reset 200
Producción local sin red
GET orders 404
GET orders/demo-order-a 404
GET guides/fixture 404
GET summary 404
GET listing-rules 404
POST listing-rules 404
POST runs 404
POST reset 404
POST guides 404
/laboratorio 200 true
/productos 200 true
/pedidos 200 true
/pedidos/demo-order-a 200 true
WireMock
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
