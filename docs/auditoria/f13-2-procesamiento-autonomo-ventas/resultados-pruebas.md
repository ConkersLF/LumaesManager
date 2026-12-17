# F13.2 · resultados pruebas

La compilación final tardó 27,05 s. Instalación con lockfile congelado, generación de Prisma, build, typecheck y lint satisfactorios. La fase test final tomó 155,05 s. Una ejecución completa de Vitest duró 133,38 s y aprobó 758/758 en 41 archivos, incluidas las 737 anteriores y 21 en autonomous-sales.test.ts. La cobertura previa incluye OAuth, custodia, recepción, ventas, mensajería, respuestas, producción y contratos web. Los 79 escenarios históricos pasaron en 8,64 s.

BFF correcto. La matriz visual de disponibilidad registró 60 comprobaciones y 52 solicitudes sin fallos. La verificación posterior de cuatro vistas de personalizaciones obtuvo 20 llamadas correctas. Estas pruebas de disponibilidad no certifican equivalencia visual píxel por píxel.

La regresión de F13.1 incluyó 102 ciclos. La carga de ventas inicial confirmó 100 de 100 obligaciones despachadas y consumidas con dos participantes, 200 entregas, 100 duplicadas, cero errores finales, pendientes, revisiones, recuperaciones o transmisiones en esa carga. Otras 100 solicitudes fueron rechazadas tras revocar. Véanse concurrencia-integridad y rendimiento para el alcance temporal.

El ensayo de 30 minutos añadió 120 ventas y 120 duplicados. El balance acumulado del rango de ventas de prueba fue de 379 obligaciones, 379 recibos de consumo únicos y 384 intentos. Se recuperaron 760002, 760003, 760004, 760006 y 760010. Hubo fallos inducidos y denegaciones deliberadas. Ninguna obligación quedó pendiente. Los cursores incremental y de reconciliación terminaron en versiones 16 y 8, completos y sin marca de hueco. No hubo escrituras comerciales externas. El estado se midió antes de ejecutar las regresiones históricas.

