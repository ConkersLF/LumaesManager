# F13.2 · configuracion servicios

Solo para una instalación nueva y desechable, con PowerShell 7, Docker de contenedores Linux y bloque 139 libre. No repetir init sobre los recursos conservados. Todas las rutas parten de la raíz del repositorio.

1. Ejecutar scripts/audit-f12.ps1 con -SubnetId 139 -Development en fases init, build, database, upgrade, migrations, services, seed, bff y visual. Ejecutar scripts/f132-fixture.ps1 y la fase probe. La muestra genera su propia clave de prueba, en un volumen separado.
2. scripts/f132-prepare.ps1 agrupa Legacy, Verify y Upgrade como acciones independientes. Legacy instala el original en la base poblada. Verify es un ensayo explícito de F13.1 con cuenta sintética. Upgrade verifica ambos esquemas mediante scripts/f132-extensions.ps1. El ensayo de esta entrega utilizó los pasos por separado antes de agruparlos. No ejecutar los arneses de fallo fuera del laboratorio.
3. scripts/f132-run.ps1 setup aprovisiona Linux una sola vez. up arranca la administración. grant realiza la concesión explícita de prueba con el OWNER sintético y cierra sesión. start y provider inician mediador y proveedor en ese orden. web detiene únicamente la web del proyecto de pruebas.
4. agent ejecuta la serie de 30 minutos. Ciclo nominal de 1.2 s más el tiempo del trabajo. Notificación cada 15 s, consulta incremental cada 5 min y reconciliación cada 10 min. check admite las sondas acotadas definidas en f132-check.cjs.
5. Al terminar, up y revoke cierran la concesión. Verificar cero concesiones abiertas. stop apaga agente, proveedor y mediador. La fase stop de audit-f12.ps1 detiene los contenedores restantes del proyecto. Los volúmenes permanecen.

SIGTERM detiene los turnos del agente y cierra los clientes del mediador. Tras un corte brusco hay que recuperar obligaciones por vencimiento y reiniciar el proveedor junto al mediador, pues comparte su espacio de red. Las pruebas no disponen de un supervisor permanente.

