# Retorno externo y amenazas

| Amenaza | Control y límite |
|---|---|
| Pérdida de Strict en navegación externa | GET público limitado al documento de continuación. No lee datos de sesión ni intercambia códigos. El script sustituye la URL por su ruta y hace POST desde el mismo origen. Sin JavaScript no se completa. |
| CSRF e intercambio de sesiones | Host web:3000 y Origin exacto, comprobación Sec-Fetch-Site, acción interna, sesión y rol OWNER del negocio comprobados por F04. El mismo usuario en otra sesión tampoco coincide. |
| Repetición y carreras | Consumo Lua previo al intercambio. Sin reintento. Comprobación adicional de autorización antes de HTTP y tras la respuesta. Sin transacción distribuida con el proveedor. |
| Filtración | Documento sin recursos externos, no-store, no-referrer, CSP con nonce y sin marcos. No refleja la consulta. La URL inicial necesariamente contiene parámetros de protocolo. Evitar registrar consultas y cuerpos en futuros proxies. |
| Parámetros ambiguos | POST solo acepta state y code o error=access_denied en cualquiera de los dos órdenes. Formato restringido al proveedor ficticio. Rechaza duplicados, campos extra, escapes alternativos y destinos del usuario. |
| SSRF o redirección abierta | Orígenes constantes en servidor, callback exacto, fetch con redirect error, red interna y secreto de formato sintético. |
| Dependencias caídas | Redis y PostgreSQL son obligatorios. Fallo cerrado o resultado incierto. Errores sin cuerpo del proveedor. |

El GET no es una autenticación. El documento indica que la cuenta no está vinculada. Una navegación ajena puede cargarlo, pero no completar la autorización. La prueba de Chromium contrasta presencia de la cookie sin imprimir su valor. Para la futura separación de hosts API y panel habrá que diseñar otra continuación autenticada y revisar cookies, TLS y registros. No trasladar sin cambios esta ruta local a producción.
