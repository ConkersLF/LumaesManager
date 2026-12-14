# Cambios locales F11.1

Base fe19971ea1e2049d212124277deab56936b335d9 más F10.2A.2 sin confirmar. Se conservaron los cambios y las auditorías anteriores.

| Archivo | Función |
|---|---|
| packages/database/prisma/schema.prisma | Tres modelos aditivos |
| packages/database/prisma/migrations/202612130001_catalog/migration.sql | Tablas, restricciones y permisos |
| apps/api/src/market/catalog-engine.ts | Resolución pura y totales exactos |
| apps/api/src/market/catalog.ts | Validación, autorización, catálogo sintético, concurrencia e instantáneas |
| apps/api/src/admin-catalog.ts | Entrada Fastify con guardas de ámbito y sesión |
| apps/api/src/main.ts | Registro privado junto a snapshots |
| apps/web/app/api/admin/catalog/route.ts | BFF local, sin interfaz visual |
| apps/api/test/catalog.test.ts | 30 pruebas Vitest |
| scripts/catalog-check.cjs | Recorrido HTTP de comprobación tras seed |
| CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md | Continuidad |

Sin cambio de lógica del Laboratorio, worker, transporte comercial, proyección F09, vistas v01–v10 ni lanzador. La copia de ejecución del perfil de pruebas se preparó fuera del repositorio y no añade otro perfil permanente. No se preparó el índice ni se creó commit o etiqueta.
