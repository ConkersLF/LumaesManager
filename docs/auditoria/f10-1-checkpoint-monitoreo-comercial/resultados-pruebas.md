# Ejecución del checkout F10.1

|Comprobación repetida|Resultado|
|---|---|
|Instalación congelada y construcción sin caché|Correctas, incluido monitor|
|Prisma, seed y migraciones|10 desde vacío y 9 → 10 con 24 tablas conservadas|
|Build, typecheck y lint|Aprobados|
|Vitest sin paralelismo de archivos|363/363 en 22 archivos, 66.26 s|
|Subconjuntos incluidos F08, F09 y F10|48, 42 y 36 pruebas respectivamente|
|Laboratorio privado|79/79 por identificador del catálogo|
|Renovación F06|100 ciclos, 100 solicitudes efectivas|
|F07 y F09|100 ciclos por serie, sin duplicación de efecto|
|BullMQ|300 ciclos, 1,200 trabajos verificados|
|Programación F10|100 pares, 100 avances compatibles|
|Fallos de procesos|Dos terminaciones reales recuperadas|

## BullMQ

En C con las aserciones de sesión y aislamiento originales, cuatro lotes fríos de 25, 100 ciclos en caliente y 100 concurrentes con ancho diez. Cuatro trabajos por ciclo. Se verificaron las secuencias PASS y salida correcta de los seis procesos. No se suman estas comprobaciones al total de Vitest.

## Administración y UI existente

GET autenticado devolvió 200 en /, /pedidos, /pedidos/demo-order-ship-overdue, /productos, /laboratorio e /integracion/mercadolibre. Login disponible y logout 200. La primera sonda auxiliar esperaba redirección HTTP tras salir. Next.js respondió 200 con NEXT_REDIRECT hacia /login sin el pedido protegido. Se comprobó 401 de /api/auth/session con sesión revocada y navegación efectiva de Chromium a /login. Verificación de acceso y rutas, sin revisión visual exhaustiva ni cambios de pantalla.

Las tres lecturas privadas sin sesión devolvieron 401. Con sesión se verificaron diagnóstico, lista, detalle, paginación, límite 50, parámetros inválidos 400, ausencia 404, negocio distinto 401 y generación obsoleta 503. Se conservaron el identificador de 20 dígitos como texto, total "99.98", cantidad "2", opcionales nulos y clasificación desconocida. Sin datos personales innecesarios. Se verificaron commercial=false, source=contract en ventas, environment=testing en diagnóstico y automationAllowed=false. El handoff distingue el contrato del BFF habitual.

Los resultados de duración, interrupción y restauración tienen informe propio. Se ejecutaron en esta fase. Las cifras de F10 anteriores no se contabilizan.
