# F12.1 · deduplicacion mensajes

SalesNotice protege la identidad del evento y BuyerReply posee unicidad por tenant y external. Son barreras distintas. La inserción con omisión de duplicado y posterior lectura se ejecuta dentro de la transacción de consumo. Una nueva generación no clona el mensaje. Se requiere nueva lectura verificada para crear una fuente en ese ámbito.

Se conserva la primera versión. Una huella incompatible conserva un sobre cifrado alternativo en ReplySource, marca MANUAL_REVIEW y oculta el mensaje en esa observación. La consulta agrupada prioriza el conflicto. Dos identificadores distintos con contenido igual permanecen separados. Las correcciones no sustituyen ni concatenan textos. El orden de observación y la fecha declarada permanecen disponibles por separado. Los eventos con el mismo id no fuerzan una segunda consulta. Para conciliación se usa otro evento autorizado.
