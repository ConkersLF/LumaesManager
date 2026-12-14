# Acceso desde Windows

|Evidencia|Alcance|
|---|---|
|Propietario|Comunicó aceptación manual satisfactoria de la aplicación actual. Se registra por separado|
|Lanzador|--status confirmó los siete procesos, PostgreSQL, Redis, API, web, worker y WireMock saludables. OAuth ficticio en ejecución sin healthcheck individual. Perfil normal|
|Cliente HTTPS|El verificador Node del BAT comprobó el formulario en https://127.0.0.1:3447/login con certificado de la entrada y validación de IP|
|Microsoft Edge Windows|Versión 159.0.4402.55, automatizado sin interfaz con perfil efímero y huella de la entrada. GET login 200, campos de usuario y contraseña visibles. No se usó la cuenta del propietario en esta fase|
|Chromium aislado|Sesiones ficticias, navegación, consultas, errores, temas y controles dentro del clon. No se atribuyen esas pruebas a Edge|

El registro de Windows identifica Edge como navegador HTTPS predeterminado. PowerShell 5.1 inicia el puente y se confirmó PowerShell 7.7.0. El problema del BAT antiguo que apuntaba al puerto 3000 y al proyecto de desarrollo quedó resuelto. Se mantiene el requisito de navegador con perfil independiente y confianza acotada a la huella de la clave efímera. No se modificaron políticas globales, certificados de sistema, hosts ni DNS.
