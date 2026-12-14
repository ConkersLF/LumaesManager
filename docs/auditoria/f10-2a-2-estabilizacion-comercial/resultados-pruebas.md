# Resultados privados · 13 de diciembre de 2026

| Comprobación | Resultado observado |
|---|---|
| pnpm 10.34.9 | install --offline --frozen-lockfile --strict-peer-dependencies sin red, correcto |
| Docker | deps, aplicación y Chromium construidos. Dos avisos InvalidDefaultArgInFrom en Dockerfile.monitor, argumentos APP y DEPS proporcionados |
| Prisma | generate correcto, 10 migraciones terminadas en base aislada |
| pnpm build, typecheck y lint | correctos |
| Vitest sin paralelismo de archivos | 427 de 427 en 26 archivos, 52.96 s |
| Nuevos casos | 3 duraciones y 1 discontinuidad, 1 política de transporte y 1 aprovisionamiento |
| Regresión | 421 previos conservados, incluidos OAuth, F04, custodia, transporte, durabilidad y contratos |
| Escenarios | 79 PASS en lab.mjs test |
| Concurrencia | 100 ciclos de custodia, 100 de recepción durable, 100 de ventas y 100 de programación concurrente |
| Ventas | 400 entregas, 300 únicas, 100 duplicadas, 300 terminadas, 200 efectos, cero regresiones |
| Monitor final | 60.60 s, 59 avisos nuevos más uno inicial, 60 completados, 60 efectos, una renovación, 102 sincronizaciones, cero errores de servicio |
| OAuth privado | cross-site en ambas direcciones, caducidad, navegador ajeno, reuso, doble reintento, revocación y manipulación comprobados |
| Operación | dos terminaciones recuperadas, dos observadores de corte, reinicio bloqueado y renovación incierta |
| SSR y BFF | 10 respuestas directas comprobadas, recurso ajeno 404, Chromium con 54 órdenes |
| Matriz visual | 11 vistas por 5 anchos (1920, 1366, 820, 390, 320) por 2 temas, 110 combinaciones, cero incidencias detectadas |
| SQL temporal | 4 rechazos, alta ficticia, revocación, rollback, restricción original validada |

Las pruebas adicionales de navegador y SQL no se suman a Vitest. La matriz automática verificó carga, contenido, desbordamiento, foco y tema según vista. No sustituye una evaluación visual humana. Se comprobaron además filtros, fecha inválida sin envío, detalle inexistente y detalle incompleto. No se alteraron cuotas F04. Las primeras ejecuciones del monitor requirieron corregir la captura del 401, separar la pestaña expirada y volver a /continue antes de verificar revocación. La repetición integral terminó correctamente. No se utilizó Edge ni un proveedor real. La muestra breve no acredita disponibilidad continua.
