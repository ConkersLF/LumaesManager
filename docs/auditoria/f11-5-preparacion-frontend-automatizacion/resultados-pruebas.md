# F11.5 · resultados pruebas

## Ejecución final del código funcional

- Instalación pnpm 10.34.9 offline con lockfile congelado, sin red, correcta. Docker build, Prisma generate, compilación, TypeScript y ESLint aprobados. Se corrigió un escape innecesario hallado por ESLint antes de la ejecución final. Dockerfile.monitor conserva dos avisos de argumentos de base con APP y DEPS suministrados.
- Vitest 548/548 en 30 archivos, 73,11 segundos. Los 520 casos previos permanecieron. Se añadieron 24 en private-flow.test.ts y cuatro en catalog-bff.test.ts. Los casos web de indisponibilidad usan dobles de prueba.
- Laboratorio 79 PASS. Las matrices F11.1 A–J, F11.2 A–T y F11.3 A–X se cubren dentro de Vitest. No se suman como pruebas independientes.
- F11.2 produjo 100 decisiones únicas en 200 llamadas concurrentes. F11.3 V procesó 100 trabajos, 200 participantes, 100 recepciones y 100 confirmaciones sin duplicados, incertidumbre, reintentos ni errores en ese bloque. Mediana total privada 79 ms, p95 127, p99 156, máximo 207. La suite de flujo privado registró 120 identidades distintas en 120 llamadas. Los POST del seed son adicionales.
- Las pruebas F11.5 verificaron paginación más allá de 50 filas, filtros, aislamiento, historial por venta y paquete, versiones concurrentes, límites y conservación de claves y resultados. La carrera antes del armado dejó cero intentos en la intención invalidada.
- Chromium, BFF y SQL correctos en normal 54, empty 0 y exceptions 54. El arnés ampliado pasó en normal y exceptions. Matriz representativa de 11 rutas por dos temas y dos tamaños, 44 comprobaciones sin fallos y 20 solicitudes administrativas sin error. El recorrido adicional usa una sonda local de F11.4. No se ejecutó el menú BAT sobre los servicios del propietario.

## Docker

Una composición independiente lumaaudit124, redes internas backend, private y simulator, sin puertos publicados. Volúmenes testpg y testredis conservados. Tamaños de imágenes con capas compartidas de 1,75 GB para aplicación, 2,81 GB para navegador y 1,62 GB para deps. Tras stop con 30 s, PostgreSQL, Redis, Worker y OAuth ficticio salieron con 0. API, Web y WireMock con 143, sin evidencia de vaciado exhaustivo. Siete detenidos, cero OOM. No se limpiaron otros recursos.
