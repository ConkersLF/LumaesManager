# Evidencia final F09

|Comprobación|Resultado|
|---|---|
|Instalación pnpm con lockfile congelado y peers estrictos, construcción Docker, Prisma, build, typecheck y lint|Correctos|
|Migraciones y seed|10 desde cero y actualización de 9 a 10, 24 tablas preservadas|
|Vitest sin paralelismo entre archivos en lumaf09d|327 de 327, 21 archivos, 46.40 s|
|Pruebas anteriores y nuevas|285 anteriores, 42 nuevas|
|Catálogo de simulación|79 de 79 PASS cotejados por ID|

Se repitieron las regresiones F03, F04, OAuth, custodia, inbox y adaptador. F06 registró 100 renovaciones en 100 ciclos. F07 contó 100 eventos únicos, 200 duplicados, 100 obligaciones y 100 efectos. Se conservaron las 48 pruebas F08.

La sonda autenticada devolvió 200 en Inicio, Pedidos, Detalle, Productos, Laboratorio e integración. Funcionaron inicio, callback y baja ficticios. Se observaron 401 sin sesión, 403 de protección de acción u origen y 400 de entrada inválida. Sin inspección visual ni autorización real.

## Confiabilidad de F09

100 ciclos con PostgreSQL, reservas vencidas de forma determinista, competencia por una misma obligación, reentrega posterior al commit, cancelación y estado antiguo. Cada ciclo incluyó dos entregas iniciales iguales y otros dos eventos independientes.

|Indicador de esa serie|Total|
|---|---:|
|Entregas internas|400|
|Eventos únicos y obligaciones persistidas|300|
|Duplicados|100|
|Obligaciones DONE|300|
|Efectos de proyección|200|
|Efectos duplicados, regresiones, pendientes y órdenes en revisión|0 cada uno|

El tercer evento único de cada ciclo era una observación anterior. No generó otro efecto. La serie no son 400 solicitudes comerciales ni una prueba de capacidad de red.

## Recuperación y conciliación

- Trabajo BullMQ real retirado en el laboratorio y recuperado con otra reserva. Un consumidor real confirmó la proyección. Interrupciones de despacho y poscommit mediante excepciones inyectadas en barreras, sin matar el proceso del sistema en F09.
- En lumaf09b se detuvo Redis y se confirmó una obligación pendiente en SQL. Al recuperar Redis se comprobó su publicación en BullMQ. Esta sonda separada terminó al comprobar el despacho. La primera invocación de la sonda falló al resolver módulos desde la raíz y se repitió con las rutas compiladas. La serie de 100 ciclos no incluye esa obligación.
- Se ensayaron fallos antes y después de confirmar cursor, dos escritores, repetición de página, cambio de total, solapamiento, cancelación, hueco de historial, deduplicación y conservación de una venta ausente. Se detuvo una respuesta antigua con barrera hasta confirmar la cancelación más reciente.
- A verificó una línea de 20 lapiceros. B conservó 20, 10, 5 y 4 unidades en cuatro líneas, incluida USB estándar. C separó dos variantes y preservó sus UUID al reordenar. D agrupó dos órdenes por paquete. E rechazó reversión de cancelación. F mantuvo clasificación desconocida. SQL bloqueó automatización por diseño. No hubo método de envío.

Las ejecuciones parciales previas no se suman al total. Los cuatro proyectos se detuvieron. Los resultados finitos no garantizan ausencia de fallos en producción.
