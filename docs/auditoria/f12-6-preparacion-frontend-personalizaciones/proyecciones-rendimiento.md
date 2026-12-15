# F12.6 · proyecciones rendimiento

Ensayo F126 del flujo privado. Se filtró por observed desde el inicio de la muestra y status paid. Se incluyó una liberación fragmentada con 10 selecciones alternadas de 20 piezas, además de ventas sin instrucciones. En otra prueba se comprobaron 50 eventos alternados en 100 piezas. La sonda BFF cubrió estados mixtos y filtro combinado de SKU, publicación, estado comercial, producción e incidencia.

|Ventas|Página de 50|SQL|Catálogo ms|Indicadores ms|Bytes JSON|RSS bytes|
|---:|---:|---:|---:|---:|---:|---:|
|50|1|16|29.45|0.088|38557|545165312|
|50|1 repetida|16|11.78|0.034|38557|545165312|
|100|1|16|12.70|0.055|38537|545165312|
|100|2|16|13.16|0.092|38558|545165312|
|500|1|16|30.88|0.295|38539|545296384|
|500|10|16|28.36|0.199|38563|545296384|
|1000|1|16|50.29|0.284|38542|546922496|
|1000|20|16|45.83|0.299|38564|546922496|

Prisma instrumentado por eventos query. Tiempo de catalog con transacción y autorización interna, sin red HTTP ni sesión previa del BFF. El tiempo de indicadores es el acumulador final. RSS corresponde al proceso completo de Vitest y no al coste aislado. No se registraron sentencias ni parámetros. El número de consultas fue constante para estas muestras.

El servidor lee metadatos por conjuntos, clasifica y aplica los filtros derivados antes de paginar. Las filas fuera de página no llegan al navegador. El consumo depende del tamaño del conjunto filtrado, de las revisiones y del diario leído. Se carga el diario del conjunto y sólo se reproducen las transiciones de la última liberación por venta. El bloqueo del ámbito puede aumentar la espera concurrente. No se midieron miles de órdenes con diarios largos simultáneos. Estas observaciones no constituyen un SLA ni justifican índices nuevos.
