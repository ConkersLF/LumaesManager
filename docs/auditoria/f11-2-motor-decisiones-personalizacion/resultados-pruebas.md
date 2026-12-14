# Resultado final · 13 de diciembre de 2026

Se ejecutó pnpm exec vitest run --no-file-parallelism después del último cambio funcional. Una sola ejecución finalizó en 58.36 s con 28 archivos aprobados de 28 y 490 pruebas aprobadas de 490. Incluye las 457 existentes y 33 nuevas. No se sumaron las ejecuciones de desarrollo.

| Verificación | Resultado |
|---|---|
| Instalación | pnpm 10.34.9 offline, frozen-lockfile y strict-peer-dependencies sin red, correcta |
| Construcción | Aplicación y navegador correctos. Dos avisos de ARG sin defecto en Dockerfile.monitor con APP y DEPS suministrados |
| Prisma, build, tipos y lint | Correctos |
| Migraciones | 11 a 12 y cero a 12, market_disabled vigente |
| Laboratorio histórico | 79 PASS |
| Catálogo F11.1 | 30 pruebas incluidas, casos A–J |
| Motor F11.2 | 33 pruebas incluidas, casos A–T |
| Procesamiento y seguridad | Regresión F04, OAuth, F09, custodia, recepción, contratos, aislamiento y catálogo incluidas |
| Disponibilidad | Chromium con 54 órdenes sintéticas, seis rutas históricas, SSR, BFF, recurso ajeno 404 |
| Operaciones administrativas | Evaluación, vista previa, reintento, resultado vigente, historial y revisión comprobados por HTTP |

En el ensayo P de la suite final se recibieron 200 evaluaciones en 100 ciclos con dos participantes. Se persistieron 100 decisiones y 100 identidades únicas, con 0 borradores equivalentes duplicados, 0 obsoletas, 0 conflictos y 0 errores en ese bloque. Los escenarios negativos de cancelación, edición concurrente y obsolescencia se comprobaron fuera de P. Hubo 0 intentos de escritura de mensajería en los transportes controlados observados. No se implementó transporte comercial de escritura.

Una consulta adicional sobre PostgreSQL arrojó cero grupos activos repetidos por propietario y conversación, cero decisiones con automatización habilitada y cero inconsistencias entre estado original y presencia de borrador. La comprobación HTTP independiente generó WAITING_DATA con evidencia insuficiente, sin texto. Rechazó datos de identidad suministrados por el cliente, origen ajeno, recurso inexistente y operación de envío no admitida.

En el desarrollo se corrigió el intento inicial de instrumentar un prototipo protegido. Se emplearon las observaciones nativas del transporte. Un nombre de variable duplicado en la sonda HTTP auxiliar se corrigió antes de ejecutarla con éxito. No se relajaron las aserciones ni se modificó el producto después de la suite final. Los resultados son experimentales y no acreditan ausencia universal de carreras o duplicados.
