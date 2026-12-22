# Respaldo y recuperacion

scripts/verify-identity-3c.cjs ejecuta admin backup y verify con PostgreSQL privado. Intercepta stdin y stdout dentro del proceso para evitar material en consola y omite DROP DATABASE al finalizar Verify para preservar almacenamiento. Lee de la base restaurada stopped=true, DESHABILITADO, marcador y capacidades vacías. Ensaya clave incorrecta, alteración del sobre, generación, estado y marcador. No prueba Rehydrate ni abre copias del propietario. H-07 sigue pendiente.
