# Eventos, observaciones y efectos

Unicidad de evento por ámbito, tópico e ID estable. La reentrega incrementa duplicates. Si cambian recurso o fecha conocida con el mismo ID se conserva una fila de revisión y se marca la original. Un ID ausente produce una obligación independiente en recepción directa. Los recorridos de órdenes crean señales independientes y toleran solapamiento.

El consumo vuelve a verificar generación con bloqueo compartido de la conexión. Tras la consulta toma bloqueo transaccional por ámbito, tópico y recurso. La actualización de reserva, proyección, líneas y efecto se confirma o revierte en conjunto. Clave de efecto por ámbito, recurso, propósito y huella de respuesta normalizada. La repetición de una observación idéntica no crea efecto nuevo. Una entrega posterior al commit encuentra la obligación cerrada.

Se compara last_updated del recurso, no la fecha de aviso. Se ignoran observaciones anteriores. Ante empate contradictorio, falta de versión comparable, pérdida de calidad o reversión de cancelación se conserva la proyección y se señala revisión. Se conserva la precisión de milisegundos de PostgreSQL. Empates no ordenables requieren conciliación.
