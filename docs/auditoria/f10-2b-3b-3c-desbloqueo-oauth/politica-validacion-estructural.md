# Politica validacion estructural

oauth.cjs y egress.cjs exigen access y refresh distintos de 1 a 4096 caracteres ASCII visibles, tipo bearer, expires_in entero 1–86400 y vendedor esperado. Se conservan los identificadores numéricos mediante su representación textual al analizar JSON. Se verifica la vigencia antes y después de consultar la identidad. Scope admite hasta 2048 caracteres, tokens ASCII según parse y separación por espacios. Los repetidos clásicos conservan normalización con aviso. La ruta granular rechaza duplicados.
