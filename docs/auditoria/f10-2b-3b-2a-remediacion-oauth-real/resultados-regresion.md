# F10.2B.3B.2A · Regresión ejecutada tras el cambio funcional

|Control|Resultado nuevo|
|---|---|
|Construcción Docker de aplicación con generación Prisma y pnpm build|OK|
|pnpm typecheck y pnpm lint|Ambos código 0|
|Vitest sin paralelismo de archivos|792/792, 42 archivos|
|Escenarios node /lab/lab.mjs test|79/79|
|Chromium OAuth|14/14|
|POSIX en tmpfs sin red|13/13|
|Imagen corregida, Compose, flujo integral, rechazo, cierre, recuperación y concurrencia SQL|OK en laboratorio|

Vitest conserva la suite anterior de 777 casos con expectativas de compatibilidad actualizadas y añade cinco variantes positivas y diez de auditoría, además de nuevas aserciones dentro de casos existentes. Los 10 bloques Docker históricos y 18 migraciones reportados en 3A.1 no se contabilizan como una repetición completa nueva. Se ejecutaron las integraciones afectadas. No se repitió la validación visual general.

Incidencias del entorno — la primera ejecución POSIX falló en setgroups. La repetición con SETGID y SETUID en el contenedor efímero aprobó 13 casos. El primer lanzador Chromium omitía la configuración PostgreSQL de prueba y falló autenticación. El lanzador específico R6 con la configuración privada de lumaaudit141 completó las 14 pruebas. No se cambió contraseña alguna. Se detuvieron ambos laboratorios.
