# F10.2B.3B.3A · Política de validación

1. Tipo string, máximo 2048 unidades UTF-16, caracteres visibles RFC salvo comillas dobles y barra inversa. Solo SP ASCII como separador. Se toleran repeticiones de SP y bordes. Controles, Unicode y cadenas vacías se rechazan.
2. Deduplicación y orden canónico sin cambiar mayúsculas. Se identifican valores exactos conocidos y se clasifica el resto sin aceptarlo.
3. Ruta básica acreditada localmente — read y offline_access, con write opcional. Los conjuntos mixtos, desconocidos o granulares requieren revisión. El mínimo es una condición conservadora de esta ruta y no una afirmación universal sobre Mercado Libre.
4. Verificar respuesta estructurada, token de acceso y refresh distintos y válidos, expiración entera positiva hasta 86400 s. El cálculo comienza antes del POST y se verifica también al volver de identidad.
5. El mediador comercial solo vincula un token de acceso válido del canje a la ventana correspondiente si el identificador textual concuerda y la política de permisos es satisfactoria. Su vigencia máxima es el menor de 60 s y el tiempo restante estimado.
6. El coordinador exige que user_id y el id de /users/me coincidan con el vendedor aprovisionado como texto. Solo entonces sella credenciales. La cadena canónica de held sigue siendo la básica. No se habilita comercio.
