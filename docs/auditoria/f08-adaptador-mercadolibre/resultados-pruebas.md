# Evidencia saneada · 12 de diciembre de 2026

|Comprobación ejecutada|Resultado|
|---|---|
|Instalación Docker sin caché, pnpm install --frozen-lockfile --strict-peer-dependencies|correcta|
|Generación Prisma 7.10.1, build, typecheck y lint|correctos|
|Despliegue limpio y seed|9 migraciones|
|Actualización de 8 a 9 en lumaf08m|22 de 22 huellas previas iguales|
|pnpm exec vitest run --no-file-parallelism en lumaf08r|285 de 285 en 20 archivos, 39.55 s|
|Suite previa|237 aprobadas|
|market.test.ts|48 aprobadas|
|Laboratorio WireMock, catálogo contrastado por ID|79 de 79|
|Recepción durable|100 ciclos, 100 eventos únicos, 200 duplicados, 100 obligaciones y 100 efectos|

La suite anterior incluye política de configuración (26), administración (33), OAuth (39), custodia (34), inbox (35) e integración web de Mercado Libre (12), entre otras. La regresión web es automatizada y no equivale a una inspección visual ni al ensayo OAuth multidominio. No se repitió como prueba independiente el benchmark histórico de dos series de 500 peticiones.

Primer ensayo con 47 pruebas nuevas correcto. Al añadir la prueba 48 se modificó artificialmente la expiración en SQL y falló la renovación por inconsistencia de datos autenticados. Se corrigió el ensayo adelantando el reloj sin modificar la fila. La ejecución final completa se hizo en un proyecto nuevo.

## Aislamiento y exposición

Proyectos exclusivos lumaf08h, lumaf08j, lumaf08k, lumaf08m, lumaf08n y lumaf08r. APP_ENV=testing y ML_MODE=disabled. Validación de Compose y de los siete contenedores de la corrida final, red privada interna, sin puertos publicados, montajes de entrada de solo lectura y volúmenes de prueba separados. Se verificó la red interna y la ausencia de ruta IPv4 predeterminada en API sin sondear destinos externos. Solo se usó el transporte de memoria para los contratos Marketplace.

Se revisaron registros de API, web, worker, proveedor ficticio y pruebas por patrones y valores de laboratorio. Sin coincidencias sensibles. Se decodificaron 266 claves del espacio de simulación Redis sin patrones de credenciales buscados. El módulo no encola secretos. Se trata de comprobaciones puntuales, sin garantía sobre trazas de un futuro transporte.

No hubo autorización comercial ni prueba en producción. No se incluyen cuerpos privados, volcados, archivos de entorno ni logs en bruto.
