# Evidencia final de validación

La ejecución completa posterior al último cambio funcional utilizó pnpm exec vitest run --no-file-parallelism. El recuento se acredita dentro de una sola ejecución. No se añaden pruebas parciales, sondas externas ni repeticiones a su total.

| Control | Resultado |
|---|---|
| Instalación | pnpm 10.34.9 offline con frozen-lockfile y strict-peer-dependencies sin red |
| Build, generación Prisma, typecheck y lint | Correctos. Dos avisos sobre argumentos sin defecto de Dockerfile.monitor, proporcionados en la compilación |
| Migraciones | 13 desde vacío y actualización desde 12, 36 tablas anteriores comparadas |
| Suite | 520 de 520 en 29 archivos, 73,39 s. Incluye 490 anteriores y 30 nuevas |
| Catálogo y decisiones | 30 pruebas de catálogo con A–J y 33 de decisiones con A–T |
| Mensajería de prueba | 30 pruebas nuevas, 24 escenarios A–X |
| Laboratorio | 79 escenarios históricos |
| PostgreSQL | Ninguna intención con más de un intento, sin auditoría o con más de una transición SENDING |
| Contratos y UI | Chromium privado, 54 órdenes de prueba, detalle fuera de ámbito 404, autenticación, SSR, inicio, pedidos, productos, laboratorio e integración |
| BFF adicional | Resumen autorizado, historial ajeno 404, origen ajeno 403, identidad inyectada y acción de envío no admitida 400 |

El primer ensayo físico reveló que una conexión inicial del despachador podía esperar hasta la recuperación de Redis. Se configuró el productor para no reintentar la conexión de forma indefinida y limitar la espera de conexión. El Worker conserva su política propia de reconexión. La suite se volvió a ejecutar después del ajuste.

La sonda adicional obtuvo dos intenciones persistidas y reservó un trabajo. Se detuvo Redis, se verificó que el despacho no podía proseguir y que ambas intenciones seguían en SQL. Después se detuvo PostgreSQL, se intentó consumir el ticket y se verificaron cero recepciones en el servidor privado. Se restauraron ambos servicios y se comprobaron dos intenciones con cero intentos. El ensayo coordinó las fases mediante señales de disponibilidad. Terminó correctamente y no está incluido en el total de Vitest de la suite de producto.

Los [resultados de concurrencia](concurrencia-recuperacion.md) y [latencias](monitoreo-rendimiento.md) pertenecen a la ejecución final. El alcance de interfaz fue disponibilidad y regresión funcional. No se repitió la matriz histórica de 110 combinaciones visuales.

