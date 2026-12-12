# Resultados de F06.1

Los resultados de la batería son históricos. En el cierre se repitieron únicamente verificaciones dirigidas al criterio aclarado. Véase [detalle y límites](resolucion-criterio-oauth.md).

| Control | Resultado |
|---|---|
| Docker sin caché | Correcto. pnpm install --frozen-lockfile --strict-peer-dependencies |
| Prisma y compilación | Cliente 7.10.1 y pnpm build correctos |
| PostgreSQL nuevo | Siete migraciones y seed correctos |
| Actualización independiente | Seis finalizadas antes, siete después. Solo se añadió 202612120001_fixture_vault. El pedido sintético conservó la misma huella de fila completa |
| Typecheck y lint | Salida 0 |
| Vitest | 17/17 archivos, 190/190 pruebas en 35,97 segundos. Incluye F03, F04, 39 casos OAuth y 34 de custodia |
| Catálogo WireMock | 79/79 PASS contra los identificadores esperados |
| Chromium F05 | Cuatro comprobaciones satisfactorias entre sitios distintos |
| Renovación | 100 ciclos, 200 contendientes, 100 reentregas antiguas, 100 peticiones medidas en el proveedor |
| Contrato HTTP | Comprobado con y sin custodia. Observación inicial de state resuelta por aclaración autorizada |

## Regresión BullMQ

scripts/f02-cycles.mjs se ejecutó con F02_DISPOSABLE=yes en contenedores independientes del proyecto lumaf061s. Cada serie obtuvo sesión mediante login F04 con usuario de prueba y usó la llave interna de simulación. Se escalonó el comienzo de los seis procesos cinco segundos sin modificar cuotas.

| Serie | Índices PASS verificados | Ciclos | Trabajos |
|---|---|---:|---:|
| cold, cuatro lotes | 0 a 24 en cada uno | 100 | 400 |
| warm | 0 a 99 | 100 | 400 |
| parallel, grupos de diez | 0 a 99 | 100 | 400 |
| Total | Seis salidas 0 | 300 | 1200 |

Cada PASS requiere cuatro resultados. Se validaron 300 trabajos normales completados al primer intento, 300 completados al segundo, 300 fallos previstos al tercero y 300 ventas con resultado standard sin personalización. Los fallos esperados forman parte del ensayo.

El criterio original, ya sustituido, prohibía state en cualquier respuesta. El ensayo HTTP independiente la contrastó sin imprimir valores. No se modificaron pruebas ni lógica para satisfacerla.

## Cierre · nuevas comprobaciones

Inicio 401 sin sesión, 400 con entrada inválida y 200 con sesión. Seis parámetros y S256, sin commercial en el inicio. Callback 200 y reutilización 400. Resumen 200 con commercial falso y 404 sin custodia. Se verificaron cabeceras, referencias y almacenamiento web. Etiqueta anotada confirmada.
