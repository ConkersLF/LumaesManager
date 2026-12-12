# F02 · Resultados del entorno desechable

11 de diciembre de 2026. Docker Engine 29.9.2, Compose 5.6.1, Node 24.22.3, pnpm 10.34.9 y Vitest 4.1.12.

| Validación | Antes | Después |
|---|---|---|
| Build de Dockerfile, generación Prisma y pnpm build | Correcto | Correcto |
| pnpm typecheck y pnpm lint | Ambos correctos | Ambos correctos |
| PostgreSQL 18 | Cinco migraciones aplicadas a volumen nuevo y seed correcto | Mismo volumen aislado, sin migraciones adicionales |
| Vitest | 48/49, falla ok con cero intentos | 53/53 en 11 archivos |
| Barrera independiente | 3/3 fallan sobre la secuencia antigua | 3/3 pasan más un caso de transición |
| WireMock | Inventario de 79 | 79 PASS en lab.mjs test, identificadores contrastados uno por uno |

La instalación congelada en la primera construcción usó caché de Docker. Se realizó además una instalación independiente en directorio vacío de un contenedor sin red con los manifiestos de los ocho proyectos, workspace y lockfile, mediante pnpm install --offline --frozen-lockfile --strict-peer-dependencies. Se reutilizaron 422 paquetes del almacén, cero descargas, 40.5 s. pnpm informó que omitió el script de @scarf/scarf 1.4.0. No se autorizó ninguna ejecución adicional. El resultado acredita el lockfile con el almacén disponible, no la disponibilidad futura del registro.

Los 49 históricos se mantienen (39 web, 5 base, 5 diagnóstico). Se agregan 4 en API. La suite completa final duró 2.46 s. Los 79 escenarios se contabilizan aparte. docs/TESTING.md aún describe 74. Los cinco finales del catálogo son auto-mixto, guias-mixtas, sin-grabado, guia-ausente y guia-rechazada. Hay pruebas directas del simulador y otras del worker.

## Ensayo HTTP con API y worker compilados

| Modalidad | Ciclos completos | ok / completed / 1 | retry / completed / 2 | fail / failed / 3 | sale / completed / standard |
|---|---:|---:|---:|---:|---:|
| Frío | 100 | 100 | 100 | 100 | 100 |
| Caliente | 100 | 100 | 100 | 100 | 100 |
| Concurrente | 100 | 100 | 100 | 100 | 100 |
| Total | 300 | 300 | 300 | 300 | 300 |

1,200 trabajos comprobados en las ejecuciones finales. Cada ciclo exige los cuatro resultados antes de emitir PASS. Se verificó conteo y unicidad de índices por proceso, además de seis códigos de salida cero. En la primera tentativa del guion la aserción de venta omitía personalization. Se corrigió para exigir el objeto completo con status standard y personalization [false]. La tentativa interrumpida se excluyó del total. No se modificó el procesamiento de ventas.

- Frío significa procesos Node de API y worker nuevos y cola UUID nueva en cada ciclo. Cuatro contenedores de 25 ciclos. PostgreSQL, Redis, WireMock e imagen permanecen disponibles.
- Caliente mantiene un par de procesos y una cola durante 100 ciclos sucesivos. Concurrente mantiene otro par y ejecuta diez lotes de diez ciclos. Dentro de cada ciclo se lanzan los tres diagnósticos y la venta en paralelo.
- El lanzador aísla el nombre exportado de la cola en memoria antes de cargar los módulos compilados. No altera archivos de contratos. Se consulta la API por loopback y se usa una venta pagada de variante sin grabado en WireMock. No se cuenta cada sondeo como trabajo.
- La barrera eliminó un trabajo después de hidratarlo. Las consultas HTTP independientes a ids ausentes devolvieron 404 tanto para diagnóstico como para venta con autorización local.

## Compatibilidad v01–v05

Pruebas de filtros, formatos, datos demo, dashboard, reglas, validación, cliente y banco de trabajo aprobadas. Las rutas siguientes devolvieron 200 con cuerpo no vacío. Última columna en caracteres de texto recibidos.

~~~text
/ 200 38229
/pedidos 200 69610
/productos 200 68727
/laboratorio 200 40468
/api/lab/orders 200 5560
/api/lab/summary 200 351
/api/lab/listing-rules 200 2815
~~~

La verificación cubre compilación, funciones probadas y respuesta HTTP. No se realizó una regresión visual ni un recorrido interactivo completo.
