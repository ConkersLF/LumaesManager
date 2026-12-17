# F13.1 · cambios implementados

|Ruta|Responsabilidad|
|---|---|
|apps/api/src/main.ts|Registro condicionado del módulo en simulación privada|
|apps/api/src/operational.ts|Comandos tipados, OWNER, control de versiones, mediación de firma, bloqueos, auditoría, lease y recuento|
|apps/web/app/api/admin/operational/route.ts|BFF POST de mismo origen, límites y sesión|
|packages/database/extensions/f131.sql|Extensión aditiva opcional y privilegios de tablas|
|apps/api/test/operational.test.ts|Validación positiva y negativa de contratos|
|scripts/f131-extension.ps1|Instalación bajo rol migrador, cotejo de tablas y catálogo en 138|
|scripts/f131-proof.ps1 y scripts/f131-proof.cjs|Escenarios, inyección de fallos y orquestación privada|
|CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md|Trazabilidad y pendientes|

Base de partida en main, ebc11e8b8910b20bcb8043de04d824310dd5c985. No se han modificado archivos de migraciones anteriores, React, BAT, servicios permanentes, credenciales del propietario ni referencias Git. Los informes F12.6.1 posteriores al checkpoint se conservan en su directorio original.

