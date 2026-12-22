# Resultados regresion

Ejecución del 21 de diciembre. Vitest secuencial en lumaaudit155 con apps/api/test e infrastructure/commercial locales montados de solo lectura. Resultado final 45/45 archivos, 831/831 pruebas (827 anteriores y cuatro casos parametrizados), 131.48 s. Incluye 52 pruebas de entorno comercial y ocho de auditoría granular. Se corrigió una longitud sintética de 365 a 375 tras una corrida intermedia que también registró 429 en autenticación. No se cambió el límite.

Build, typecheck y lint finalizaron con código 0 en Linux sin red. WireMock 79/79. Chromium monitor.cjs comprobó OAuth simulado entre sitios y recuperación, 100 ciclos schedule, 60 efectos y cero errores. 13/13 controles POSIX en candidata con tmpfs. Backup/Verify integrado aprobado dos veces sobre v3. Las 60 pruebas visuales generales son históricas y no se repitieron. Se detuvo lumaaudit155 al terminar.
