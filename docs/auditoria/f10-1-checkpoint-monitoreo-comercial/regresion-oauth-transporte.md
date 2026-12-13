# Sesión, custodia y transporte

F03 y F04 se ejercitaron mediante suite, acceso autenticado en testing y rechazo de contexto incorrecto. Login y logout efectivos. En Chromium se verificaron sesión administrativa host-only Strict y cookie de flujo Lax, PKCE S256, state consumible una vez, rechazo de otra sesión o navegador, repetición, revocación, continuación alterada y origen demo. Retorno administrativo limpio, sin secretos, no-store, no-referrer y protección de marcos por CSP.

manager.contract.test, api.contract.test y provider.contract.test comparten el sitio registrable contract.test. Antes de cualquier alta se requiere otra prueba privada entre sitios registrables distintos, con transición de sesión, retorno y casos negativos en navegador real.

## Concurrencia y custodia

100 ciclos F06 con dos contendientes sobre la misma versión y reintento. El proveedor ficticio recibió 100 renovaciones efectivas. La suite cubre cifrado, rotación de credenciales y claves, respuestas obsoletas, resultados inciertos y desvinculación. FixtureConnection y MarketConnection conservan ámbitos distintos. En el runner privado hubo una renovación coordinada. Cuando el proveedor consumió la petición y perdió la respuesta se conservó UNCERTAIN sin repetición automática. Exigir resolución controlada antes de reanudar.

## Cobertura de pruebas y HTTPS privado

El bloque F08 de 48 pruebas y la suite de red F10 ejercitaron el adaptador y sus límites. Origen lógico oficial fijo con destino físico de ensayo privado, CA y nombre TLS, rechazo de certificados inválidos y redirecciones, control de cabeceras y SSRF, timeout, cancelación, topes de descarga y descompresión, clasificación de errores y reintentos limitados. Identificadores y decimales textuales, permisos y vendedor comprobados. Se preservó mark_as_read=false. send y write siguen bloqueadas.

Los negativos de contrato se sustentan en pruebas automatizadas y las conexiones HTTPS en un proveedor privado. Ningún resultado acredita conectividad comercial externa.
