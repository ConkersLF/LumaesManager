# Versionado y auditoría

Cada revisión añade actor, motivo, instante, vigencia, estado completo y versión consecutiva. Consultar el mismo producto y slot ordenados por versión permite reconstruir antes y después. La versión 1 conserva al creador. La desactivación añade otra versión con active falso. El rol de aplicación sólo recibe SELECT e INSERT sobre las tres tablas.

Cada transacción toma pg_advisory_xact_lock sobre el hash del ámbito. En ReadCommitted la carga posterior ve la última escritura confirmada. No hay pausas artificiales. Los índices únicos protegen por ámbito, producto, serie, versión y claves de petición. La serialización es deliberadamente conservadora para un taller pequeño. Una colisión de hash serializaría dos operaciones independientes, sin mezclar sus consultas.

revise compara expected contra la última versión, devuelve 409 si hay edición obsoleta y reconoce una repetición idéntica con el mismo actor y request. El mismo identificador con otra carga entra en conflicto. Para evaluate la repetición del mismo conjunto de órdenes y actor devuelve el JSON histórico. Usar otro request para reevaluar expresamente. history permite consultar un resultado por su clave dentro de la generación autorizada. preview sólo calcula el estado actual. No se programan reevaluaciones ni se borran resultados al editar.
