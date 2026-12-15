# F12.4 · operaciones por grupo

El servidor exige entre 1 y 200 intervalos cerrados ordenados, disjuntos, enteros, positivos y dentro de una misma línea, además de count exacto. El límite efectivo es también el cuerpo de 4096 bytes. Una línea entera de 10000 piezas usa un único rango. Para selecciones discontinuas se admiten varios rangos.

Ejemplo de fragmento para los grupos de 8, 7 y 5

```json
{"ranges":[[1,8],[9,15],[16,20]],"count":20}
```

Se comprueba cada transición en una proyección temporal. Solo si todas son válidas se inserta un evento. Si una unidad es inválida no se conserva el cambio de ninguna. Los rangos pueden corresponder a grupos consultados por pieceRead o a una selección explícita.

