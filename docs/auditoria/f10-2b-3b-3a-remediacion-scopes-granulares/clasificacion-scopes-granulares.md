# F10.2B.3B.3A · Clasificación de scopes

scope-policy.cjs separa el analizador RFC del resumen estructural. La gramática de diagnóstico de URN es deliberadamente restringida y no pretende definir todas las URN del proveedor. Solo reconoce tres componentes acotados en minúsculas con dígitos o guiones y terminación /read-only o /read-write tras dos puntos. No se deriva capacidad de esos sufijos.

|Familia observada|Tratamiento|
|---|---|
|read, write, offline_access|Comparación literal, sin convertir mayúsculas|
|ml con estructura reconocible|Contador ml y nivel descriptivo, requiere revisión|
|global con segmento admin|Contador admin, sin concesión administrativa|
|urn:mp:|Clasificación de otra unidad, rechazo|
|Otros espacios de nombres|Contador other si coincide estructura|
|URN fuera del patrón acotado|Contador malformed. Puede ser sintácticamente válida en OAuth|
|Otros valores|Contador opaque, huella privada|

Se cuentan apariciones y elementos únicos. No existe aún un permiso granular semánticamente acreditado para esta aplicación. El modelo clasifica combinaciones sin read independiente sin afirmar que carezcan de lectura externa. Tampoco las declara suficientes para identidad.
