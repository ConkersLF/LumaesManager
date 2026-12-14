# Lanzador Windows efectivo

Se inspeccionaron actualizar-lumaes.bat, lumaes-local.ps1, local-https.cjs, frontend-testing.ps1, frontend-check.cjs, frontend-data.cjs, frontend-edge.cjs, manage.ps1 y las capas Compose. El BAT actual resuelve la raíz relativa y llama al puente Windows PowerShell 5.1 con RemoteSigned de proceso. Se detecta PowerShell 7 instalado o incluido con el runtime. No usa el flujo de desarrollo por defecto de manage.ps1.

|Opción|Comportamiento comprobado en el código|
|---|---|
|1|Arranca o reutiliza servicios sanos. Compila si falta imagen y solicita confirmación si falta la instalación sintética|
|2|docker build desde el directorio actual, incluye archivos locales no ignorados aunque no tengan commit. Actualiza contenedores propios, despliega y verifica migraciones, renueva la entrada y abre Edge|
|3|Abre Edge aislado si responden servicios y formulario|
|4|Normal, vacío y excepciones con confirmación. Respeta la generación vigente si es reutilizable|
|5 y 6|Estado real y resumen de categorías de registro sin volcar datos privados|
|7|Regresión en lumareg102 separada, espera de cuota de F04, Vitest, escenarios y Chromium. No se ejecuta en cada inicio|
|8 y 0|Detener conservando volúmenes o salir dejando servicios como están|

Se ejecutó --status en la instalación del propietario y se obtuvo éxito. Las acciones que modifican el estado se comprobaron por revisión del lanzador y por sus procedimientos equivalentes en el clon aislado. No se ejecutaron --update, --verify ni --stop sobre los proyectos protegidos en esta fase. No se encontraron órdenes Git de sustitución, borrados globales ni destinos comerciales. Los errores de ejecución se capturan y el menú permite volver. La entrada verifica disponibilidad del formulario, no la validez de la contraseña.

Limitación de portabilidad de nombres y rangos fijos documentada en reconstruccion-limpia.md. Conservar este comportamiento para la instalación habitual y considerar parámetros acotados para auditorías futuras.
