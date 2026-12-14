# Regresión administrativa y SSR

Se ejercitaron GET /api/admin/sales, /api/admin/sales/{external}, /api/admin/dashboard y /api/admin/integration a través de Next y Fastify con sesión F04 y PostgreSQL reales de ensayo. Se mantuvieron source contract, environment testing, commercial false y automationAllowed false. No se ejecutaron operaciones comerciales.

|Caso|Observación|
|---|---|
|Cookie ausente y reutilización después de logout|401. La suite cubrió revocación por inactividad y expiración absoluta|
|Usuario o negocio no autorizado|Las pruebas F04 rechazaron operador ajeno y usuario deshabilitado. Una orden de otro ámbito devolvió 404|
|Contexto de vendedor|El binding de servidor fija vendedor y aplicación. La suite comprueba vendedor incompatible. No hay selector del navegador|
|Cabecera de identidad, selector, repetición y límite inválido|403 para cabecera y 400 para parámetros|
|Método POST y ruta de renovación|405 y 404|
|ID o generación de conexión sustituidos en archivo del ensayo|503 tanto en ventas como en diagnóstico|
|Errores de contrato|Decodificadores rechazaron JSON inválido, llaves extra e invariantes comerciales alteradas|
|Aislamiento|Guardas de ambiente, host y perfil, no-store y no-referrer comprobados. Sin coincidencias de campos privados en las respuestas revisadas|

## SSR por petición directa

Las rutas /, /pedidos, /pedidos/contrato/9007199254740993123 e /integracion/mercadolibre?vista=monitoreo devolvieron 307 sin cookie, con destino de autenticación. Con cookie de ensayo y Host localhost:3000 no autorizado devolvieron 200 y sin indicadores de datos contractuales. La vista de detalle mostró explícitamente ámbito no autorizado. La API de ventas con ese host devolvió 403 y sin cookie en host autorizado 401. El ID de la URL por sí solo no equivale a datos de la orden. No se encontró bypass. Revisar en la siguiente estabilización la semántica HTTP de rutas exclusivas.

## Interrupción controlada

En exceptions se detuvo solo lumack102a1-api-1. La bandeja por BFF devolvió 503. Una vez saludable volvió a 200. Con corte de lectura local, las ventas devolvieron 503 y el diagnóstico conservó stopped verdadero y summary null. El navegador mostró indisponibilidad sin filas anteriores. Tras reanudar coincidieron 55 DONE, 1 FAILED y 1 PENDING antes y después, corroborados por SQL. La revocación produjo 401 y una búsqueda posterior retiró las filas anteriores y pidió autenticación. Sin control de reactivación en el navegador.
