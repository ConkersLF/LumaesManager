# Resultados efectivos de F10.2A.1

|Comprobación|Resultado de esta ejecución|
|---|---|
|Clon sin hardlinks, Git fsck y árbol|Correcto, 480 entradas coincidentes|
|Lockfile congelado, generación de Prisma y Docker|Correcto, ocho proyectos de workspace|
|PostgreSQL independiente, seed|10 migraciones aplicadas y finalizadas. market_disabled validada|
|Build, typecheck, lint|Correctos|
|Vitest secuencial por archivo|421/421 en 26 archivos, 52.50 segundos. Sin nuevas pruebas permanentes|
|Escenarios|79 PASS con salida satisfactoria|
|F06|100 ciclos y 100 renovaciones recibidas por el proveedor ficticio|
|F07|100 únicos, 200 duplicados, 100 obligaciones y 100 efectos|
|F09|400 entregas, 300 únicas, 100 duplicadas, 300 DONE, 200 efectos y cero regresiones|
|Chromium integrado|check satisfactorio con normal, empty y exceptions, incluida orden ajena 404 en las tres ejecuciones|
|Navegación complementaria|110 combinaciones, 50 respuestas administrativas de éxito. Entrada táctil y salida mediante interfaz verificadas|
|Interrupción|Sin API 503, al recuperarse 200. Sesión revocada 401. Corte y reanudación preservan grupos de obligaciones|

## Recuentos independientes

Consulta de PostgreSQL acotada al identificador de generación publicado y la clave de ámbito derivada según F09. Se sumaron únicamente líneas activas. La comparación con la API utiliza el mismo período completo del perfil.

|Perfil|Órdenes|Pagadas|Pago pendiente|Canceladas|Revisión|Incompletas|Unidades|Trabajo pendiente|Fallidas|Cursores gap|Con error|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|normal|54|18|18|18|36|1|144|0|0|1|0|
|empty|0|0|0|0|0|0|sin filas|0|0|0|0|
|exceptions|54|18|18|18|36|1|144|1|1|2|1|

En vacío SUM SQL devuelve null por falta de filas. El contrato distingue cero órdenes de órdenes con cantidades ausentes. La bandeja vacía apareció tras iniciar sesión con toque. La primera secuencia de accesos consecutivos agotó la cuota de F04 y produjo un timeout de la sonda al esperar la navegación. Se verificó el límite en los registros, se esperó su vencimiento sin alterarlo y se completó la prueba.

Las sondas de navegación y fallos no se suman a Vitest. No se repitieron los 1,200 trabajos ni el ensayo continuo de quince minutos. Los cambios en sales.ts extraen el cálculo de ámbito y la consulta de diagnóstico sin cambiar su semántica. No se modificaron workers, colas, reservas, planificación ni transporte.
