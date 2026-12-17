# F13.1 · contratos administrativos

POST /api/admin/operational → POST /admin/operational. Módulo separado para evitar ampliar el contrato de catálogo. Solo simulación privada. Origen exacto, cabecera de acción interna, cookie humana validada, JSON con longitud declarada de 1 a 4096 bytes, sin query ni identidad delegada. Respuesta privada no-store, source contract, commercial y automationAllowed en false.

|op|Campos adicionales exactos|Resultado|
|---|---|---|
|status|page|Principal, capacidad, revisión, estado efectivo, huella y concesiones|
|history|page|Eventos en orden descendente|
|register|expected|Alta o rotación del verificador preinstalado|
|grant|expected, minutes, capability SALES_COUNT, reason PRIVATE_REVIEW|Emisión limitada|
|revoke|expected, reason OWNER_STOP|Cierre del permiso|

Páginas desde 1 hasta 10000 con 25 filas. status e history consultan la única identidad. El historial identifica al actor. Errores de formato 400, autenticación 401, autorización 403, versión 409, tamaño 413 o dependencia 503. No hay endpoint HTTP de ejecución ni React nuevo.

