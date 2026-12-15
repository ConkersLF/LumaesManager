# F12.3 · vigencia obsolescencia

El servidor genera una huella SHA-256 de la versión de algoritmo, ámbito, venta y resultado estructurado. Incluye la revisión comercial, estado, cantidades, clasificación, regla y versión, requisitos, ids de evaluación e instrucciones, vínculos y metadatos de avisos. La generación forma parte del ámbito.

assessmentCurrent e historial recomputan el resultado bajo bloqueo y comparan la huella, sin confiar en una bandera mutable. Un cambio de generación impide el acceso cruzado. Una corrección crea una huella nueva incluso si coincide el texto. La recuperación del mismo material puede volver a producir una huella anterior equivalente. Exigir revalidación dentro de cualquier futura operación de aprobación.

