# Inventario del parche F04

El punto de comparación es el árbol local de F03, no únicamente HEAD. Se confirmaron las 27 huellas de F03 y se inventariaron 193 archivos antes de comenzar. No se observaron cambios inesperados al reanudar. Tras aplicar el parche se verificaron los 205 archivos técnicos por SHA-256 contra la copia validada. Los informes anteriores y el actualizador local se mantuvieron fuera de la copia técnica.

| Área | Trabajo realizado |
|---|---|
| API | Hook de sesión, rutas de autenticación, límites Redis, eventos y eliminación del logger automático de solicitudes |
| Persistencia | Administrador, derivación y comprobación, herramienta TTY, esquema y migración aditiva |
| Next.js | Pantalla de acceso, logo compartido, cierre en la navegación móvil y de escritorio, redirección temprana y guardas por página |
| BFF | Reenvío selectivo de cookie, comprobación de sesión y de origen, rutas de autenticación y protección de handlers de laboratorio |
| Pruebas | Fixture temporal, regresión de diagnósticos con sesión real y pruebas de acceso y fallo cerrado |
| Operación | Salud de web en /login. El guion de ciclos crea su usuario de testing y se autentica sin desactivar la protección |

La selección técnica incluye 24 archivos modificados y 12 nuevos. La documentación y capturas se generan aparte. M indica cambio sobre F03 y A indica alta.

~~~text
M  apps/api/package.json
A  apps/api/src/admin-auth.ts
M  apps/api/src/main.ts
A  apps/api/test/admin-outage.test.ts
A  apps/web/app/api/auth/[action]/route.ts
M  apps/web/app/api/lab/guides/[id]/route.ts
M  apps/web/app/api/lab/guides/route.ts
M  apps/web/app/api/lab/listing-rules/route.ts
M  apps/web/app/api/lab/orders/[id]/route.ts
M  apps/web/app/api/lab/orders/route.ts
M  apps/web/app/api/lab/reset/route.ts
M  apps/web/app/api/lab/runs/route.ts
M  apps/web/app/api/lab/summary/route.ts
M  apps/web/app/laboratorio/page.tsx
A  apps/web/app/login/login.module.css
A  apps/web/app/login/page.tsx
M  apps/web/app/page.tsx
M  apps/web/app/pedidos/[id]/page.tsx
M  apps/web/app/pedidos/page.tsx
M  apps/web/app/productos/page.tsx
M  apps/web/components/AppShell.tsx
A  apps/web/lib/admin-session.ts
M  apps/web/lib/bff-guards.ts
M  apps/web/lib/lab-client.test.ts
M  apps/web/lib/lab-client.ts
A  apps/web/proxy.ts
M  compose.yaml
A  packages/database/prisma/migrations/202612110001_admin_auth/migration.sql
M  packages/database/prisma/schema.prisma
A  packages/database/src/admin-cli.ts
A  packages/database/src/admin.ts
M  pnpm-lock.yaml
M  scripts/f02-cycles.mjs
A  tests/integration/admin-fixture.ts
A  tests/integration/admin.test.ts
M  tests/integration/diagnostics.test.ts
~~~
