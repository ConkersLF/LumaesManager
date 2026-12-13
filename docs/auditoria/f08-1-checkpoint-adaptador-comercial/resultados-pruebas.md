# Resultados reproducidos

|Prueba|Resultado|
|---|---|
|Instalación congelada, Docker sin caché, Prisma 7.10.1 y build|Correctos|
|Typecheck y lint|Correctos|
|PostgreSQL limpio y seed|9 migraciones finalizadas|
|Actualización 8 a 9|22 huellas iguales y una orden de control conservada|
|Vitest sin paralelismo de archivos|285 de 285, 20 archivos, 48.50 s|
|Simulación|79 de 79 identificadores PASS contrastados con catalog.json|

Se ejecutaron las suites de administración, aislamiento, OAuth, custodia, inbox, interfaz, diagnóstico y adaptador. Los ensayos instrumentados de renovación y recepción forman parte de las 285 pruebas. Las demás comprobaciones no incrementan ese contador.

## Autenticación, OAuth y UI v06

Se probaron inicio y cierre, protección de páginas, API y BFF, PKCE S256, state de un uso, sesión ajena, expiración y revocación. La custodia cubrió cifrado, rotación, intento abandonado, baja y respuestas obsoletas. En 100 ciclos de dos clientes simultáneos hubo un ganador y una versión nueva en cada ciclo, reentrega antigua rechazada y 100 solicitudes de renovación recibidas por el proveedor ficticio en total.

Mediante sesión sintética se obtuvo 200 en Inicio, Pedidos, detalle demo-order-ship-overdue, Productos, Laboratorio e integración. BFF devolvió 401 sin sesión, 403 ante protección de origen o acción y 400 para cuerpo inválido. Consulta, inicio, confirmación ficticia, callback, estado conectado y dos bajas respondieron 200. commercial permaneció falso. Sin overlay de custodia la consulta autenticada devolvió 404. La suite web verificó errores, ambientes y bloqueo de acciones. Estas comprobaciones HTTP no incluyen inspección visual ni OAuth HTTPS real entre dominios.

## Confiabilidad BullMQ

Los seis procesos terminaron con código cero. Se cotejaron índices PASS sin huecos ni repeticiones en cada lote. Se usaron sesiones autenticadas, colas independientes y WireMock del segundo proyecto. Por ciclo se comprobó éxito, reintento, fallo previsto y recepción sintética de venta con sus estados y conteos esperados.

|Modalidad|Ciclos|Trabajos|
|---|---:|---:|
|Arranque frío, cuatro lotes de 25|100|400|
|Continua|100|400|
|Concurrente, grupos de diez|100|400|
|Total|300|1200|
