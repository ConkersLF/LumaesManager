# Alcance del parche sobre F04.1

- apps/api/src/admin-auth.ts
- apps/api/src/main.ts
- apps/api/src/oauth.ts
- apps/api/test/oauth.test.ts
- apps/web/lib/oauth.ts
- apps/web/app/auth/mercadolibre/start/route.ts
- apps/web/app/auth/mercadolibre/callback/route.ts
- infrastructure/docker/compose.oauth.yaml
- infrastructure/oauth/provider.mjs
- scripts/f05-browser.cjs
- CHANGELOG.md
- docs/PROJECT_STATUS.md
- docs/HANDOFF.md

Además se entregan los diez informes de esta carpeta y un ZIP externo a ella. El API añade dos POST bajo la guarda administrativa. La web añade el puente y la continuación sin modificar módulos existentes. El proveedor de Node usa memoria limitada a su proceso, códigos aleatorios de uso único y confirmación mediante ticket efímero. Los escenarios negativos se seleccionan en el proveedor mediante case y no desde la configuración de la aplicación.

Sin cambios en paquetes instalados, lockfile, schema, migraciones, worker, catálogo comercial, contratos compartidos o pantallas existentes. Se reutilizan crypto, fetch, ioredis y Vitest. Playwright y Chromium pertenecen únicamente al runner de validación externo. El contrato interno de custodia se mantiene en la API para evitar exponerlo al navegador.

Para retirar el parche en una revisión posterior, distinguir los archivos nuevos de las modificaciones de admin-auth.ts, main.ts y los tres documentos generales. Comparar selectivamente con 9557e09b597b6fd5483e67db65754cfa0433718f y conservar cambios posteriores del propietario.
