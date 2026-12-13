# Cambios locales de F10.2A

Base c95fa3e0941f83831c81b635acf64246de0ddcac. Sin commit, etiqueta ni cambios de índice.

|Archivo|Cambio|
|---|---|
|apps/api/src/main.ts|Registro optativo de lecturas protegidas detrás de F04|
|apps/api/src/market/sales.ts|Extracción de la misma consulta de diagnóstico y exportación del cálculo existente de ámbito|
|packages/contracts/src/index.ts|Exportación del contrato|
|CHANGELOG.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md, docs/ROADMAP.md|Continuidad de fase y entrega|
|apps/api/src/admin-sales.ts|Nuevo módulo de lecturas, selección del contexto y agregación|
|apps/api/test/admin-sales.test.ts|32 casos nuevos|
|apps/web/app/api/admin/[...parts]/route.ts|BFF con destinos y parámetros acotados|
|packages/contracts/src/admin-sales.ts|Tipos y decodificadores exactos|
|scripts/frontend-testing.ps1|Arranque, aislamiento, construcción, perfiles y regresión|
|scripts/frontend-data.cjs|Generación sintética persistida|
|scripts/frontend-check.cjs|Verificaciones Chromium, SQL y BFF|
|scripts/frontend-edge.cjs|Entrada TLS restringida a Next|

Los 14 documentos de esta carpeta y el ZIP de intercambio constituyen la entrega. .local contiene recursos de ensayo privados excluidos. No se editaron componentes visuales, schema.prisma, migraciones, lockfile, runner F10 ni proyectos históricos. La recuperación selectiva de ficheros existentes puede compararse con el checkpoint indicado. Conservar cambios posteriores del propietario y revisar diferencias antes de sustituir archivos.
