# Productos, publicaciones y variantes

CatalogProduct representa una configuración interna con id UUID. Una publicación tiene una fila base cuya variación se representa por la cadena vacía en PostgreSQL. Cada variante conocida tiene otra fila con id propio. La entrada HTTP emplea null cuando la variante no viene informada. El índice único (scope,item,variation) evita duplicación incluso de la base. Los identificadores externos se tratan como texto. Nombre y SKU no son claves y no se deduce parentesco por semejanza.

El ámbito F09 deriva de negocio, conexión y generación, aplicación, vendedor, sitio, ambiente, proveedor y tipo. Cada fila conserva esas dimensiones. El servicio limita el uso a mercadolibre, MLM, contract y testing. La configuración inicial es versión 1 con actor y fechas. Su estado efectivo se calcula de la última regla y del resultado, evitando mantener una segunda bandera que pueda quedar obsoleta. No se implementa un editor del producto maestro ni sincronización remota.

| Código ficticio | Producto | Variantes de prueba |
|---|---|---|
| MLM101 | Lapiceros de bambú | 1 grabado y 7 estándar por defecto |
| MLM102 | Lapiceros de aluminio | 2 grabado |
| MLM103 | Destapadores de madera | 3 grabado |
| MLM104 | Memorias USB de madera | 4 estándar |
| MLM105 | Posavasos de bambú | 5 sin regla |
| MLM106 | Termos de bambú | 6 conflicto |
| MLM107 | Espejos de bolsillo | 7 inactiva |
| MLM108 | Cajas de madera para anillos | 8 estándar v1 y grabado v2 |
| MLM109 | Bolsas de organza | 9 estándar con SKU repetido |

El comando install es explícito y sólo inicializa una generación vacía. No modifica publicaciones ni crea reglas a partir de otras generaciones. Son nueve bases y diez variantes. Ejemplos y tabla describen el estado inicial, antes de las pruebas de edición.
