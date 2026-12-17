# F12.6.1 · inventario docker

| Recurso | Inicio | Cierre |
|---|---|---|
|Contenedores|329, 27 activos|348, 27 activos|
|Volúmenes|106, 4.064 GB|115, 4.329 GB|
|Imágenes|105, 54.09 GB|110, 55.57 GB|
|Caché de construcción|88.11 GB|90.46 GB|

Se seleccionaron bloques libres 10.247.135.0/24 para regresión, 136 para BAT y 137 para recuperación. Cada bloque se segmentó en /26 para private, backend y simulator. Solo el 136 añadió edge en .192/26 y publicó temporalmente HTTPS loopback 3456. El 137 reutilizó la imagen de 136. Los 7 + 7 + 5 contenedores nuevos quedaron Exited. Se conservaron nueve volúmenes nuevos, dos para 135, tres por cada instalación 136 y 137 y una copia aislada de custodia. No se hizo limpieza.

Los bloques 115/117, 116, 132, 133 y 134 permanecieron reservados. Comparación por ID, nombre y estado de ejecución sin cambios de los 329 originales. El espacio indicado es global y puede fluctuar por actividad externa.

