# Registro del checkpoint local

| Dato | Valor |
|---|---|
| Rama | main |
| Padre | ebbbc3ef1140ea1875af774dd9f78e30f156c02a |
| Commit | 2a1863d261360fdf609d1916e07ce0cdf5bab7a9 |
| Árbol preparado y registrado | 6920e48f9df6a05ef9c75cf8714466cb467aec0a |
| Mensaje | chore: consolidar Lumaes Manager v01-v05 y estabilizacion BullMQ F02 |
| .gitignore local tras ajuste, SHA-256 | 011B11496AEF55C4D8D998FFF77EE0A22B4506C756CC1281A6F5A173FAFAC797 |

## Comprobaciones previas

Rama y base coincidieron. Índice vacío de cambios preparados y huella del índice coincidente con el cierre de F02.1. Las 177 altas sin seguimiento antes de aplicar exclusiones se explican por las 100 seleccionadas, 68 capturas, ocho ZIP y un actualizador. No se incorporaron rutas fuera del manifiesto. Se usaron rutas literales de la selección, incluida .gitignore.

El árbol tiene 190 archivos regulares. Frente al padre hay 100 altas y 21 modificaciones, sin eliminaciones. La modificación adicional a las 20 anteriores es .gitignore, ya registrado. Se conservaron 69 rutas sin cambios. Las 190 entradas del índice se confrontaron con sus bytes locales. Solo 18 presentaron diferencias de fin de línea. La comprobación de espacios con CR al final de línea admitido señaló 19 casos de espacio final y cuatro de línea vacía al final. No se reformatearon archivos del propietario. El árbol preparado fue idéntico al registrado.

## Huellas anteriores al commit

SHA-256 de los cinco documentos F02.1, contrastados con el ZIP de referencia, y de las cinco migraciones. Las huellas corresponden al árbol de trabajo original. Git puede normalizar finales de línea en los documentos. Los SQL se conservan con LF.

~~~text
37305C10463751C57FCCC9B63E4C277BB5785062D086919DF214D1D3288FF589  docs/auditoria/f02-1-consolidacion/archivos-a-excluir.md
0482E42A92C4609A6147BD2A5EC8A6D8C57985B537609A087DF95D85473F82DF  docs/auditoria/f02-1-consolidacion/archivos-a-versionar.md
C39B3F1F579E153E2788DF665865CFF295D2A4693730DA636E3A7C2B86836CEC  docs/auditoria/f02-1-consolidacion/plan-checkpoint.md
4B7F0D68B3E0884B88AE2CCE25788B99D82804CC558C1B8DC51159DD976AF375  docs/auditoria/f02-1-consolidacion/resumen.md
E8291147739C71F5A855C580BB7461647E19DC22E8E7A64656D1D63D2E14616A  docs/auditoria/f02-1-consolidacion/revision-seguridad.md
BADD8C8C3E518F0534F13D4552EFDF3D0E81039A062740E74278301428BFD0B6  packages/database/prisma/migrations/202611280001_foundation/migration.sql
4CC5E89EFC973EF93107A005028771BEA1AC398ABE0329876D8B72F42D43A682  packages/database/prisma/migrations/202611280002_lab_order/migration.sql
5DFDE9F57E619FFF868EF3A67EDEC9594D2B8587A39CF203218F2085A8CCC61F  packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql
09D632DEF9BEC5160E89770175BC6A3D7228D502039F81C47F937BEE1E6D25F0  packages/database/prisma/migrations/202611290001_lab_contact/migration.sql
46E96EA999357095C7FE07224BE45E9E69934E3DEE6EF2FC710DFC9D690B3CBD  packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql
~~~

## Recuperación local sin alterar el directorio original

Desde una carpeta de destino nueva y con Git disponible, comprobar primero que la etiqueta anotada del repositorio fuente se resuelve al SHA de este informe. En PowerShell:

~~~powershell
$origen = 'D:\Desarrollo\LumaesManager'
git -C $origen rev-parse 'checkpoint-f02-estable^{commit}'
git clone --no-hardlinks --no-checkout $origen .\Lumaes-restaurado
git -C .\Lumaes-restaurado checkout --detach 2a1863d261360fdf609d1916e07ce0cdf5bab7a9
git -C .\Lumaes-restaurado status --porcelain
git -C .\Lumaes-restaurado rev-parse HEAD
~~~

Detenerse ante un SHA diferente o un directorio ya existente. El estado debe estar limpio. Seguir la reconstrucción aislada con recursos nuevos. La recuperación no necesita el clon de trabajo del ensayo.

## Rutas incorporadas frente al padre

A indica alta y M modificación. Las otras 69 rutas están en el árbol sin cambios. El manifiesto integral de F02.1 está en el propio commit.

~~~text
M	.gitignore
M	CHANGELOG.md
M	apps/api/package.json
A	apps/api/src/lab-order.ts
A	apps/api/src/lab.ts
A	apps/api/src/listing-rule.ts
M	apps/api/src/main.ts
A	apps/api/src/read-job.ts
A	apps/api/test/read-job.test.ts
A	apps/web/app/api/lab/guides/[id]/route.ts
A	apps/web/app/api/lab/guides/route.ts
A	apps/web/app/api/lab/listing-rules/route.ts
A	apps/web/app/api/lab/orders/[id]/route.ts
A	apps/web/app/api/lab/orders/route.ts
A	apps/web/app/api/lab/reset/route.ts
A	apps/web/app/api/lab/runs/route.ts
A	apps/web/app/api/lab/summary/route.ts
A	apps/web/app/laboratorio/loading.tsx
A	apps/web/app/laboratorio/page.tsx
M	apps/web/app/layout.tsx
A	apps/web/app/loading.tsx
M	apps/web/app/page.tsx
A	apps/web/app/pedidos/[id]/page.tsx
A	apps/web/app/pedidos/loading.tsx
A	apps/web/app/pedidos/page.tsx
A	apps/web/app/productos/loading.tsx
A	apps/web/app/productos/page.tsx
M	apps/web/app/styles.css
A	apps/web/components/AppShell.tsx
A	apps/web/components/DashboardClient.tsx
A	apps/web/components/GuideAttachments.tsx
A	apps/web/components/LabWorkbench.tsx
A	apps/web/components/ListingRuleForm.tsx
A	apps/web/components/OrderDetailClient.tsx
A	apps/web/components/OrdersWorkspace.tsx
A	apps/web/components/ProductsWorkspace.tsx
A	apps/web/components/StatusBadges.tsx
A	apps/web/lib/bff-guards.ts
A	apps/web/lib/contracts.ts
A	apps/web/lib/dashboard.test.ts
A	apps/web/lib/dashboard.ts
A	apps/web/lib/demo-data.test.ts
A	apps/web/lib/demo-data.ts
A	apps/web/lib/format.test.ts
A	apps/web/lib/format.ts
A	apps/web/lib/lab-client.test.ts
A	apps/web/lib/lab-client.ts
A	apps/web/lib/lab-workbench.test.ts
A	apps/web/lib/lab-workbench.ts
A	apps/web/lib/order-filters.test.ts
A	apps/web/lib/order-filters.ts
A	apps/web/lib/product-rules.test.ts
A	apps/web/lib/product-rules.ts
A	apps/web/lib/rule-validation.test.ts
A	apps/web/lib/rule-validation.ts
M	apps/worker/package.json
M	apps/worker/src/main.ts
M	docs/AUTOMATION.md
M	docs/DATABASE.md
M	docs/HANDOFF.md
M	docs/PROJECT_STATUS.md
A	docs/auditoria/f01-estado-actual/matriz-funcional.md
A	docs/auditoria/f01-estado-actual/plan-implementacion.md
A	docs/auditoria/f01-estado-actual/resumen.md
A	docs/auditoria/f01-estado-actual/riesgos.md
A	docs/auditoria/f02-1-consolidacion/archivos-a-excluir.md
A	docs/auditoria/f02-1-consolidacion/archivos-a-versionar.md
A	docs/auditoria/f02-1-consolidacion/plan-checkpoint.md
A	docs/auditoria/f02-1-consolidacion/resumen.md
A	docs/auditoria/f02-1-consolidacion/revision-seguridad.md
A	docs/auditoria/f02-estabilizacion/cambios-implementados.md
A	docs/auditoria/f02-estabilizacion/diagnostico-bullmq.md
A	docs/auditoria/f02-estabilizacion/inventario-repositorio.md
A	docs/auditoria/f02-estabilizacion/pendientes.md
A	docs/auditoria/f02-estabilizacion/resultados-pruebas.md
A	docs/auditoria/f02-estabilizacion/resumen.md
A	docs/handoff/ALTA_REGLAS.md
A	docs/handoff/GUIAS_FRONTEND.md
A	docs/ui-reference/README.md
A	docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.html
A	docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.png
A	docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/resumen.md
A	docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.html
A	docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.png
A	docs/ui-reference/v02-pedidos-refinamiento/entrada/spec.md
A	docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/resumen.md
A	docs/ui-reference/v03-inicio-dashboard/entrada/referencia.html
A	docs/ui-reference/v03-inicio-dashboard/entrada/referencia.png
A	docs/ui-reference/v03-inicio-dashboard/entrada/spec.md
A	docs/ui-reference/v03-inicio-dashboard/entrega-frontend/resumen.md
A	docs/ui-reference/v04-productos-reglas/entrada/referencia.html
A	docs/ui-reference/v04-productos-reglas/entrada/referencia.png
A	docs/ui-reference/v04-productos-reglas/entrada/spec.md
A	docs/ui-reference/v04-productos-reglas/entrega-frontend/resumen.md
A	docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.html
A	docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.png
A	docs/ui-reference/v05-laboratorio-simulacion/entrada/spec.md
A	docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/resumen.md
M	infrastructure/docker/compose.simulator.yaml
M	infrastructure/mock-mercadolibre/catalog.json
A	infrastructure/mock-mercadolibre/guides/sim-listing-1-v1.png
A	infrastructure/mock-mercadolibre/guides/sim-listing-2-v1.png
A	infrastructure/mock-mercadolibre/guides/sim-listing-3-v1.png
A	infrastructure/mock-mercadolibre/guides/sim-listing-5-v1.png
A	infrastructure/mock-mercadolibre/guides/sim-listing-7-v1.png
A	infrastructure/mock-mercadolibre/guides/sim-listing-8-v1.png
M	infrastructure/mock-mercadolibre/lab.mjs
A	infrastructure/mock-mercadolibre/listing-guides.json
M	infrastructure/mock-mercadolibre/products.json
A	packages/contracts/src/contracts.ts
A	packages/contracts/src/demo-data.ts
M	packages/contracts/src/index.ts
A	packages/database/prisma/migrations/202611280002_lab_order/migration.sql
A	packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql
A	packages/database/prisma/migrations/202611290001_lab_contact/migration.sql
A	packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql
M	packages/database/prisma/schema.prisma
A	packages/integrations/mercadolibre/automation.mjs
M	packages/integrations/mercadolibre/simulated.mts
M	pnpm-lock.yaml
A	scripts/f02-cycles.mjs
~~~

Etiqueta anotada local checkpoint-f02-estable. Objeto 1d810a49b59f5d7c45357db0dc667fe109d95940. Resolución verificada al commit indicado. Sin publicación.
