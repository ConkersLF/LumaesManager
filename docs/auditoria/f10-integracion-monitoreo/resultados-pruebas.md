# Evidencia de F10

|Validación|Resultado efectivo|
|---|---|
|Instalación pnpm congelada con peers estrictos y construcción Docker|Correctas|
|Generación Prisma, build, typecheck y lint|Correctos|
|PostgreSQL limpio y seed|10 migraciones, ninguna adicional|
|Vitest sin paralelismo de archivos|363 de 363 en 22 archivos, 50.35 s|
|Regresión F03 a F09|327 pruebas previas conservadas|
|network.test.ts|36 nuevas aprobadas|
|Catálogo WireMock contrastado por identificador|79 de 79|

Las pruebas nuevas cubrieron confianza TLS, nombre, CA ajena, desvío, timeout de conexión y respuesta, cancelación, límites en crudo y gzip, JSON, cabeceras, conversación sin marcado, permisos, ámbito, material secreto y corte. El primer build exigió explicitar tipos AbortSignal para las declaraciones TypeScript. Se corrigieron y se reconstruyó. Las ejecuciones de integración siguientes son adicionales y no incrementan el contador Vitest.

## Navegador y operación

Chromium privado validó la cookie exclusiva de manager, callback, desafío y verificador PKCE, canje, retorno limpio, navegador distinto, repetición, continuación manipulada, rechazo de origen demo y sesión revocada. La prueba de CSRF cruzado se completó con un cliente Node que valida la CA privada. El cliente auxiliar de Playwright no compartía la resolución privada de Chromium. No se desactivó verificación de certificados.

Se confirmó una renovación entre dos intentos simultáneos. Un segundo ensayo hizo consumir la credencial al proveedor y perder la respuesta. El registro quedó UNCERTAIN sin repetición. El receptor privado rechazó cliente sin certificado y vendedor ajeno. Las consultas administrativas, detalle, paginación inválida y ausencia de sesión dieron las respuestas esperadas. Activar el corte después de leer conservó la obligación sin confirmar, el receptor respondió 503 y una instancia nueva con la misma concesión siguió bloqueada.

Dos procesos hijos recibieron SIGKILL en las barreras de reserva y poscommit. La reserva se venció artificialmente. No hubo segundo efecto. En una ejecución separada se detuvo Redis, se confirmó persistencia SQL y al restablecerlo se retiraron dos trabajos de prueba para simular pérdida. La nueva reserva y el consumidor produjeron dos efectos. Sin PostgreSQL se obtuvo 503 y tras recuperarlo 200. Los servicios fueron restablecidos antes del cierre. [Restauración](respaldo-recuperacion.md) comprobada en un tercer proyecto.

## Ensayo continuo preliminar

Se eligió un minuto para cubrir varios turnos de despacho y dos revisiones rápidas. Los intervalos largos se ensayaron además con reloj controlado. Se confirmó un único avance por cada uno de 100 pares de ejecuciones concurrentes de sincronización.

|Métrica|Valor|
|---|---:|
|Tiempo medido, incluido drenaje|60.453 s|
|RSS máximo muestreado de Node|261.22 MiB|
|CPU del proceso respecto a un núcleo|4.24 %|
|Conexiones PostgreSQL máximas observadas en la base|7|
|Eventos distintos del tramo|59|
|Entregas HTTP del tramo, dos por evento|118|
|Obligaciones DONE acumuladas con el caso previo de caída|60|
|Efectos acumulados|60|
|Pendientes de esa serie y efectos duplicados observados|0|
|P50, P95 y máximo por par de solicitudes|19.63, 54.88 y 57.36 ms|
|Tareas con último estado fallido al muestrear|0|

Operaron gateway privado, proveedor TLS, renovación, despacho, consumo, sincronización, conciliación y recuperación, con PostgreSQL y Redis. Sin reinicio inesperado durante el minuto. Los dos cierres forzados de hijos fueron anteriores al intervalo. La renovación coordinada se ejecutó antes del cronómetro. Se observaron 102 búsquedas acumuladas, incluidas las 100 de reloj controlado, una conciliación y una incremental adicional. Se verificaron cursores initial, incremental, reconcile y missed. Las búsquedas de calendario utilizaron páginas vacías de contrato. Las páginas con datos, huecos y variaciones también se validaron por la regresión F09. Los valores de CPU y memoria excluyen Chromium y otros contenedores. Las latencias no son percentiles por solicitud individual.

## Regresiones y aislamiento

F06 registró 100 renovaciones para 100 ciclos. F07 registró 100 eventos únicos, 200 duplicados, 100 obligaciones y 100 efectos. F09 registró 400 entregas para 300 obligaciones y 200 efectos, sin regresiones observadas. Las seis páginas existentes respondieron 200 tras autenticación. El BFF conservó 401, 403, 400, flujo ficticio y baja.

La red interna se verificó sin salida IPv4 predeterminada en API. Revisión por patrones sin coincidencias sensibles en los registros examinados y 296 claves del espacio de simulación Redis. No equivale a una prueba exhaustiva de todos los registros futuros. No se contactaron endpoints comerciales. Se detuvieron los tres proyectos de ensayo.
