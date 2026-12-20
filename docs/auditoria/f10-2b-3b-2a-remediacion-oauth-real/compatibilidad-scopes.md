# F10.2B.3B.2A · Compatibilidad de permisos

|Entrada|Interpretación local|
|---|---|
|read y offline_access, en cualquier orden|Obligatorios para esta integración|
|write además de los anteriores|Se conserva como dato externo. No habilita escritura|
|Espacios ASCII de borde o repetidos|Tolerancia acotada al separador SP|
|Permisos conocidos repetidos|Conjunto único ordenado y aviso scope_duplicate si se acepta|
|READ, órdenes, etiquetas funcionales, valores con dos puntos, punto, coma, barra o dígitos|Pueden ser tokens sintácticos. Si no figuran en la lista exacta se rechazan como scope_unexpected|
|Solo read, solo offline_access o write sin requisitos|scope_missing|
|Ausente, vacío o solo espacios|scope_omitted o scope_empty|
|null, objeto, matriz u otro tipo no textual|scope_invalid_type|
|Tabulador, salto, control, no ASCII, comillas dobles o barra inversa|scope_invalid_format|
|Más de 2048 unidades UTF-16|scope_too_long antes de dividir|

Una coma nunca separa permisos. Se conservan mayúsculas y minúsculas. La tolerancia de espacios es una decisión local de interoperabilidad más amplia que la gramática estricta. La lista explícita sigue limitada a tres nombres. No se infiere acceso de un secreto, refresh, grant o aprobación de aplicación.
