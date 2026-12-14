# Evidencia saneada de validación

13 de diciembre de 2026. Ejecución en un único proyecto privado lumaaudit120.

| Comprobación | Resultado |
|---|---|
| Instalación congelada | pnpm 10.34.9 install --offline --frozen-lockfile --strict-peer-dependencies con red desactivada |
| Docker, Prisma generate y build | Correctos. Dockerfile.monitor avisó de dos ARG sin valor por defecto, suministrados al construir |
| Typecheck y lint | Correctos también después del último ajuste |
| Actualización 10 a 11 | Sólo migración del catálogo, 30 tablas previas sin cambios observados |
| Despliegue desde cero | 11 migraciones y market_disabled validada |
| Suite completa inicial | 455 de 455, 27 archivos, 52.90 s. Incluye 427 históricos y 28 de catálogo |
| Suite final de catálogo | 30 de 30, 2.02 s. Incluye dos pruebas nuevas de aislamiento y autorización explícita |
| Total distinto | 427 anteriores más 30 nuevas, 457 aprobadas |
| lab.mjs test | 79 PASS |
| Escenarios de negocio | A–J cubiertos dentro de Vitest |
| Chromium privado | 54 órdenes sintéticas, ámbito ajeno 404, SSR y BFF verificados |
| Recorrido HTTP del catálogo | Correcto antes y después del ajuste final |

El último ajuste añade bloqueo compartido de las órdenes leídas, estado de configuración y dos casos nuevos. Se volvió a compilar y ejecutar tipos, lint, catálogo y BFF. No se repitió la suite histórica completa después de ese ajuste. El total indicado cuenta casos distintos, no ejecuciones. Los ensayos de concurrencia históricos se ejecutaron dentro de la regresión solicitada, sin campañas adicionales.

La prueba de catálogo usa PostgreSQL y sesiones de prueba. Incluye doble creación, reintento con la misma clave, edición obsoleta, evaluación concurrente, conservación de historia, cambio de vendedor, coincidencia de SKU, bloqueo de conversión, CSRF y revocación. La comprobación de pedido usa el bloqueo de fila durante lectura, sin una prueba de carga prolongada de escritores F09.

El recorrido scripts/catalog-check.cjs se ejecuta tras seed en una base desechable. Usar la imagen de aplicación con la red privada de la web, montar el script como sólo lectura y la cuenta efímera de ensayo en /account. Crea y desactiva una regla de prueba. Nunca ejecutarlo contra datos del propietario. Se comprobó disponibilidad en inicio, pedidos, detalle histórico, productos, laboratorio e integración. No se repitió la matriz de 110 combinaciones visuales de F10.2A.2.
