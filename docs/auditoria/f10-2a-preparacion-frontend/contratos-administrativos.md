# Contratos administrativos

Fuente ejecutable en packages/contracts/src/admin-sales.ts. Tipos SalesList, SaleDetail, IntegrationSnapshot y SalesDashboard exportados desde @lumaes/contracts. Convertir el JSON de éxito con readSales, readDetail, readIntegration o readDashboard según ruta. Comprobar HTTP antes de decodificar. Usar fetch relativo al mismo origen con cache no-store, credentials same-origin y sin cabeceras de identidad.

|GET de Next|Proyección interna|Parámetros|
|---|---|---|
|/api/admin/sales|/admin/sales|limit, offset, external, status, payment, review, incomplete, from, to|
|/api/admin/sales/{external}|/admin/sales/{external}|Ninguno adicional|
|/api/admin/integration|/admin/integration|Ninguno|
|/api/admin/dashboard|/admin/dashboard|from, to|

Cada éxito tiene source contract, environment testing, commercial false y automationAllowed false. Campos obligatorios en JSON incluso si admiten null. Fechas ISO UTC con milisegundos. Duraciones en ms. Los timestamps Unix del supervisor F10 no se emiten en esta instantánea. IDs y decimales viajan como cadenas. No usar Number para convertir IDs, cantidades o dinero. Calidad unknown o un estado no reconocido requieren tratamiento explícito.

|HTTP|Interpretación|
|---|---|
|200|Datos válidos, lista vacía o diagnóstico reducido. Preservar null y distinguir calidad incompleta|
|400 parameters|Clave repetida, filtro no permitido, valor o rango inválido|
|401 session_required|Falta cookie válida en el navegador|
|401 session_invalid|Sesión ya no aceptada, incluidas expiración o revocación|
|403 denied o environment|Origen, rol o identidad rechazados o perfil incompatible|
|404 missing o route|Orden fuera de ámbito, ausente o ruta no reconocida|
|405|Método sin soporte, el framework puede responder sin JSON|
|503 unavailable|API, base, autenticación dependiente de Redis, generación, corte, concesión o esquema no disponible|
|504 timeout|Expiró la espera de Next al consultar API|

Ejemplo de error del BFF en las consultas GET

~~~json
{"error":"unavailable"}
~~~

La entrada TLS puede denegar antes del BFF sin cuerpo. No traducir errores en listas vacías. En 503 consultar diagnóstico si está disponible. No repetir indefinidamente. Los cuatro handoffs detallan tipos y ejemplos independientes.
