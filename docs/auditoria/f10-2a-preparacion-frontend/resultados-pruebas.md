# Evidencias saneadas de F10.2A

## Regresión en lumareg102

|Prueba ejecutada|Resultado|
|---|---|
|Dependencias|pnpm 10.34.9 con lockfile congelado y peers estrictos. Verificación offline sin red, ocho proyectos. Aviso de script omitido de @scarf/scarf sin cambio de permisos|
|Docker y Prisma|Aplicación e imagen monitor construidas con argumentos APP y DEPS. Generación correcta. Docker advierte de ARG sin valor por defecto|
|Base|Diez migraciones aplicadas en base nueva y seed correcto. Segunda instalación independiente en lumaui102|
|Build, typecheck, lint|Correctos|
|Vitest|395/395 en 23 archivos, 51.14 s. Las 363 pruebas previas y 32 nuevas en admin-sales.test.ts|
|Laboratorio|79 líneas PASS, salida correcta|
|F06|100 ciclos concurrentes, 100 renovaciones recibidas|
|F07|100 únicos, 200 duplicados, 100 obligaciones y 100 efectos|
|F09|400 entregas, 300 únicas, 100 duplicadas, 300 DONE, 200 efectos, 0 regresiones|
|F10 desde imagen|Chromium, PKCE, origen, reutilización, navegador extraño, manipulación, dos terminaciones recuperadas y 100 avances en 100 pares concurrentes|

La ventana del runner F10 duró 60.568 s con 59 pares y cero errores. El total acumulado de 60 DONE y 60 efectos incluye el caso de recuperación. Hubo una renovación y 102 búsquedas acumuladas. Pasaron el corte, reinicio bloqueado, renovación incierta y sesión revocada. Se repitió el runner porque se extrajo la consulta compartida de diagnóstico. No se repitieron el ensayo largo ni los 1,200 trabajos de F10.1. No hubo cambio en planificación, transporte comercial, cola ni gestión de reservas.

## Pruebas fuera del total de Vitest

- Chromium real en la red privada, sin interceptar respuestas. Inicio de sesión F04 desde web, cookie Strict y HttpOnly, recorrido del BFF hasta API y PostgreSQL. Rutas /, /pedidos, /pedidos/demo-order-ship-overdue, /productos, /laboratorio e /integracion/mercadolibre disponibles. Logout y reutilización de cookie denegada con 401. Se comprobó disponibilidad HTTP, sin auditoría visual de píxeles.
- Perfiles empty, normal y exceptions aprobados. Lista vacía, páginas de 50 y 4 sin repetir IDs, orden repetible, filtros de pago, estado, revisión, calidad y límites de período. Comparación directa del total SQL contra listado, diagnóstico y agregado. Detalle de tres líneas con seis unidades, variantes, paquete compartido, pago aprobado, envío proyectado y caso sin envío. Una orden existente de otro ámbito devolvió 404.
- Sin sesión 401, cabecera de identidad 403, selector y parámetros inválidos 400, ruta desconocida 404 y POST 405. En regresión se sustituyeron temporalmente los identificadores del archivo de control. Conexión errónea y generación caducada devolvieron 503. Con STOP se denegaron ventas y se obtuvo diagnóstico reducido sin capacidades. Se restituyó el control original de ensayo. Sin API en ejecución el BFF devolvió 503 unavailable. Se reinició la API de regresión.
- Desde Windows un cliente HTTPS verificó el certificado local explícitamente, el host, flags de cookie y respuestas 200 de login, las cuatro consultas y logout por 127.0.0.1:3447. Se volvió a ejecutar después de detener y arrancar el entorno. seed confirmó reutilización de la generación. El navegador automatizado fue Chromium interno. No se abrió una ventana interactiva de Edge en el escritorio.
- Al cierre se comprobó ausencia de contenedores en ejecución de ambos proyectos, con cuatro volúmenes conservados y redes internas separadas.

## Incidencias resueltas durante la preparación

Se corrigieron el formato de claves ficticias requerido por F05, una comilla del script de arranque y la topología de la entrada TLS. La primera sonda de privacidad confundió el código sintético de grupo de cancelación buyer con una propiedad de comprador. Se verificaron los campos de las respuestas mediante los decodificadores exactos y se corrigió la sonda para identificar nombres de propiedades. Las series finales pasaron. No se redujeron las pruebas anteriores.
