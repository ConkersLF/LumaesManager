# F12.3 · validacion por linea

Se compara la revisión más reciente de cada línea con SalesOrder y SalesLine. Se comprueban actividad, cantidad entera, publicación, variante, revisión, regla actual y versión. CatalogEvaluation debe contener esa revisión y una línea con el mismo id, cantidad y regla.

La salida asocia line, item, variation, quantity, classification, rule, ruleVersion, requirements, requirementVersion, evaluation, instructions y version. Las revisiones antiguas se señalan con STALE. Se excluyen sus instrucciones del cómputo vigente. Una línea inactiva con historia sigue visible, sin aportar unidades activas.

