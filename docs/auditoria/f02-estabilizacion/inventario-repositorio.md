# Inventario y reproducción · F02

Base main ebbbc3ef1140ea1875af774dd9f78e30f156c02a. Git registró al inicio 20 archivos modificados y 161 sin seguimiento, incluidos documentos y referencias visuales. La revisión ejecutada requiere el árbol local. HEAD por sí solo no la reproduce.

## Archivos críticos

- package.json raíz y por espacio de trabajo, pnpm-workspace.yaml, pnpm-lock.yaml, tsconfig.base.json, configuración ESLint y Dockerfile. Generar cliente y compilar paquetes antes de consumir dist.
- apps/api/src/main.ts, lab.ts, lab-order.ts, listing-rule.ts y read-job.ts. apps/worker/src/main.ts y packages/contracts/src/{index,contracts,demo-data}.ts deben viajar juntos. La web requiere rutas, BFF, componentes, librerías y estilos de las cinco entregas.
- packages/database/prisma/schema.prisma, configuración Prisma, init.sql, seed y migraciones en orden: 202611280001_foundation, 202611280002_lab_order, 202611280003_lab_order_access, 202611290001_lab_contact, 202611290002_lab_rule_creation. Las últimas cuatro estaban sin seguimiento.
- La superposición de simulación monta packages/integrations/mercadolibre en /adapter e infrastructure/mock-mercadolibre en /lab como solo lectura. El import dinámico de automation.mjs usa simulated.mts. lab.mjs se ejecuta como subproceso. Incluir catalog.json, products.json, listing-guides.json, guides/*.png y mappings. WireMock requiere sus mappings y la base necesita su archivo de inicialización.
- Excluir datos locales, credenciales, materiales criptográficos, logs, respaldos, dumps, node_modules y compilados. La plantilla de ambiente se consulta aparte. No copiar secretos ni incluir archivos de ambiente en la entrega.

## Reconstrucción

1. Partir de la revisión local verificada por las huellas de abajo. Se usó git ls-files -co --exclude-standard y se copiaron rutas relativas sin docs/, archivos de ambiente ni .local/ a .local/f02b714. No se copió .git. Los archivos de F02 se sincronizaron tras la prueba roja. Se compararon los 131 archivos de la copia final. Solo compose.yaml difiere por sustitución de la etiqueta compartida por lumaf02b714:test y escritura del YAML en la copia. La lista de huellas corresponde al origen antes de las notas de continuidad.
2. Usar siempre un nombre de proyecto y etiqueta privados nuevos, sin redes, volúmenes ni imágenes previas. Generar credenciales independientes aleatorias en la copia con APP_ENV testing y ML_MODE disabled. No reutilizar archivos del propietario. El archivo temporal se retiró al terminar.
3. Desde la copia formar el prefijo de Compose con los parámetros siguientes, sustituyendo el identificador por otro libre:

~~~sh
docker compose --env-file .env.testing -p lumaf02b714 -f compose.yaml -f infrastructure/docker/compose.simulator.yaml -f infrastructure/docker/compose.testing.yaml --profile simulation
~~~

4. Comprobar la configuración efectiva sin imprimir secretos. Exigir red privada interna, volúmenes exclusivos, cero puertos publicados y entorno testing. No arrancar localhost. Usar el prefijo anterior para cada línea:

~~~sh
build api
up -d --wait postgres redis wiremock
run --rm migrate
up -d --wait api worker web
exec -T api pnpm --filter @lumaes/database seed
exec -T api pnpm typecheck
exec -T api pnpm lint
exec -T api pnpm test
exec -T api node /lab/lab.mjs test
~~~

5. Construir la imagen con el guion final incluido o montarlo en solo lectura en /workspace/scripts/f02-cycles.mjs como en el ensayo. Con el mismo prefijo, lanzar cuatro veces la primera línea y una vez cada una de las demás en contenedores separados:

~~~sh
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs cold 25
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs warm 100
run --no-deps --rm -e F02_DISPOSABLE=yes api node scripts/f02-cycles.mjs parallel 100
~~~

6. Exigir salidas cero y comparar los índices PASS por instancia. Al terminar retirar exclusivamente los recursos del proyecto temporal verificado. En F02 se retiraron sus contenedores, volúmenes, red y etiqueta de imagen. La copia y bitácoras quedan ignoradas bajo .local, fuera del ZIP.

## Estado Git inicial completo

M indica modificación y ?? archivo sin seguimiento.

~~~text
 M CHANGELOG.md
 M apps/api/package.json
 M apps/api/src/main.ts
 M apps/web/app/layout.tsx
 M apps/web/app/page.tsx
 M apps/web/app/styles.css
 M apps/worker/package.json
 M apps/worker/src/main.ts
 M docs/AUTOMATION.md
 M docs/DATABASE.md
 M docs/HANDOFF.md
 M docs/PROJECT_STATUS.md
 M infrastructure/docker/compose.simulator.yaml
 M infrastructure/mock-mercadolibre/catalog.json
 M infrastructure/mock-mercadolibre/lab.mjs
 M infrastructure/mock-mercadolibre/products.json
 M packages/contracts/src/index.ts
 M packages/database/prisma/schema.prisma
 M packages/integrations/mercadolibre/simulated.mts
 M pnpm-lock.yaml
?? apps/api/src/lab-order.ts
?? apps/api/src/lab.ts
?? apps/api/src/listing-rule.ts
?? apps/web/app/api/lab/guides/[id]/route.ts
?? apps/web/app/api/lab/guides/route.ts
?? apps/web/app/api/lab/listing-rules/route.ts
?? apps/web/app/api/lab/orders/[id]/route.ts
?? apps/web/app/api/lab/orders/route.ts
?? apps/web/app/api/lab/reset/route.ts
?? apps/web/app/api/lab/runs/route.ts
?? apps/web/app/api/lab/summary/route.ts
?? apps/web/app/laboratorio/loading.tsx
?? apps/web/app/laboratorio/page.tsx
?? apps/web/app/loading.tsx
?? apps/web/app/pedidos/[id]/page.tsx
?? apps/web/app/pedidos/loading.tsx
?? apps/web/app/pedidos/page.tsx
?? apps/web/app/productos/loading.tsx
?? apps/web/app/productos/page.tsx
?? apps/web/components/AppShell.tsx
?? apps/web/components/DashboardClient.tsx
?? apps/web/components/GuideAttachments.tsx
?? apps/web/components/LabWorkbench.tsx
?? apps/web/components/ListingRuleForm.tsx
?? apps/web/components/OrderDetailClient.tsx
?? apps/web/components/OrdersWorkspace.tsx
?? apps/web/components/ProductsWorkspace.tsx
?? apps/web/components/StatusBadges.tsx
?? apps/web/lib/bff-guards.ts
?? apps/web/lib/contracts.ts
?? apps/web/lib/dashboard.test.ts
?? apps/web/lib/dashboard.ts
?? apps/web/lib/demo-data.test.ts
?? apps/web/lib/demo-data.ts
?? apps/web/lib/format.test.ts
?? apps/web/lib/format.ts
?? apps/web/lib/lab-client.test.ts
?? apps/web/lib/lab-client.ts
?? apps/web/lib/lab-workbench.test.ts
?? apps/web/lib/lab-workbench.ts
?? apps/web/lib/order-filters.test.ts
?? apps/web/lib/order-filters.ts
?? apps/web/lib/product-rules.test.ts
?? apps/web/lib/product-rules.ts
?? apps/web/lib/rule-validation.test.ts
?? apps/web/lib/rule-validation.ts
?? docs/auditoria/f01-estado-actual/matriz-funcional.md
?? docs/auditoria/f01-estado-actual/plan-implementacion.md
?? docs/auditoria/f01-estado-actual/resumen.md
?? docs/auditoria/f01-estado-actual/riesgos.md
?? docs/auditoria/intercambio/f01-estado-actual.zip
?? docs/handoff/ALTA_REGLAS.md
?? docs/handoff/GUIAS_FRONTEND.md
?? docs/ui-reference/README.md
?? docs/ui-reference/intercambio/v01-pedidos-bandeja-entrega.zip
?? docs/ui-reference/intercambio/v02-pedidos-refinamiento-entrega.zip
?? docs/ui-reference/intercambio/v03-inicio-dashboard-entrega.zip
?? docs/ui-reference/intercambio/v04-productos-reglas-entrega.zip
?? docs/ui-reference/intercambio/v05-laboratorio-simulacion-entrega.zip
?? docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.html
?? docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/01-bandeja-escritorio-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/02-filtro-por-revisar-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/03-drawer-detalle-unificado-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/04-drawer-multiproducto-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/05-drawer-asignacion-por-pieza-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/06-modo-oscuro-1920x1080.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/07-portatil-1366x768.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/08-tableta-820x1024.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/09-movil-bandeja-390x844.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/10-movil-drawer-390x844.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/11-no-regresion-laboratorio.png
?? docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/resumen.md
?? docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.html
?? docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrada/spec.md
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/01-escritorio-1920x1080-normal.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/02-portatil-1366x768-normal.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/03-tableta-820x1024-normal.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/04-tableta-820x1024-filtros-activos.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/05-movil-390x844-normal.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/06-movil-390x844-chips-activos.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/07-movil-390x844-drawer.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/08-modo-oscuro-escritorio-1920x1080.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/09-modo-oscuro-movil-390x844-chips.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/10-estado-sin-resultados-1366x768.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/11-no-regresion-inicio.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/12-no-regresion-laboratorio.png
?? docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/resumen.md
?? docs/ui-reference/v03-inicio-dashboard/entrada/referencia.html
?? docs/ui-reference/v03-inicio-dashboard/entrada/referencia.png
?? docs/ui-reference/v03-inicio-dashboard/entrada/spec.md
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/01-escritorio-normal-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/02-portatil-normal-1366x768.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/03-tableta-normal-820x1024.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/04-movil-normal-390x844.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/05-escritorio-oscuro-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/06-movil-oscuro-390x844.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/07-diagnostico-abierto-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/08-estado-vacio-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/09-estado-sin-urgentes-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/10-estado-error-parcial-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/11-estado-no-disponible-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/12-no-regresion-pedidos-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/13-no-regresion-laboratorio-1920x1080.png
?? docs/ui-reference/v03-inicio-dashboard/entrega-frontend/resumen.md
?? docs/ui-reference/v04-productos-reglas/entrada/referencia.html
?? docs/ui-reference/v04-productos-reglas/entrada/referencia.png
?? docs/ui-reference/v04-productos-reglas/entrada/spec.md
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/01-escritorio-normal-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/02-portatil-normal-1366x768.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/03-tableta-normal-820x1024.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/04-movil-normal-390x844.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/05-escritorio-oscuro-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/06-movil-oscuro-390x844.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/07-filtros-combinados-chips-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/08-drawer-detalle-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/09-guia-ampliada-modal-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/10-alta-regla-formulario-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/11-estado-vacio-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/12-estado-error-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/13-separacion-laboratorio-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/14-no-regresion-inicio-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/15-no-regresion-pedidos-1920x1080.png
?? docs/ui-reference/v04-productos-reglas/entrega-frontend/resumen.md
?? docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.html
?? docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrada/spec.md
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/01-escritorio-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/02-portatil-1366x768.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/03-tableta-820x1024.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/04-movil-390x844.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/05-oscuro-escritorio-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/06-oscuro-movil-390x844.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/07-timeline-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/08-mensajeria-guias-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/09-guia-ampliada-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/10-historial-seleccion-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/11-reset-confirmacion-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/12-estado-vacio-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/13-error-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/14-movil-resultado-390x844.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/15-no-regresion-inicio-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/16-no-regresion-pedidos-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/17-no-regresion-productos-1920x1080.png
?? docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/resumen.md
?? infrastructure/mock-mercadolibre/guides/sim-listing-1-v1.png
?? infrastructure/mock-mercadolibre/guides/sim-listing-2-v1.png
?? infrastructure/mock-mercadolibre/guides/sim-listing-3-v1.png
?? infrastructure/mock-mercadolibre/guides/sim-listing-5-v1.png
?? infrastructure/mock-mercadolibre/guides/sim-listing-7-v1.png
?? infrastructure/mock-mercadolibre/guides/sim-listing-8-v1.png
?? infrastructure/mock-mercadolibre/listing-guides.json
?? packages/contracts/src/contracts.ts
?? packages/contracts/src/demo-data.ts
?? packages/database/prisma/migrations/202611280002_lab_order/migration.sql
?? packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql
?? packages/database/prisma/migrations/202611290001_lab_contact/migration.sql
?? packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql
?? packages/integrations/mercadolibre/automation.mjs
?? scripts/actualizar-lumaes.bat
~~~

## SHA-256 de entradas del árbol de origen antes de las notas de continuidad

~~~text
8B1E53B551C7EDD575244ED615CB0FD97AF8051E86F339B9E6C3FF7C193A470C  apps/api/src/lab-order.ts
A6715FF76C5C86FE5D5B25950E9AAA787C627AE0CF9CA075BCD15431F8B15B30  apps/api/src/lab.ts
ACC8D83F8EE12B886CC829467FA421A9A32C816D3EED01BD87C2CAAA6FEC8D6A  apps/api/src/listing-rule.ts
839E3753668D9F16157644EAD913AA0BEF7A3ED24317659FE0A487D2D2B85AE6  apps/api/src/read-job.ts
0E35E7EFA98D4C5F2E78A3BBEFACE97AD89728CD8AB95315B638C494310DC052  apps/api/test/read-job.test.ts
536FEEC7F7322CF46CD48575FB811090F8869A5A6EC20980BD027C83BB9ECBF0  apps/web/app/api/lab/guides/[id]/route.ts
2900E3007E923872B50D5C7C93409B67676B1157537C05B38CD1EE6FB0C110DC  apps/web/app/api/lab/guides/route.ts
57763E3025E4909E430980DC8A5A6C27C7E52BD04EFADDB4BC945A6F638A0935  apps/web/app/api/lab/listing-rules/route.ts
3C33240317AD9E7AB4B7C13C755BF54D894CE54F4F885FF6F320E6CC859735DB  apps/web/app/api/lab/orders/[id]/route.ts
762F745312854B9E01556323168797715952F6EB09ACE2175E9C9413E09CF071  apps/web/app/api/lab/orders/route.ts
EBD1CC01931F396C8A663027036EAD86471D17FB1067AFADF79142B57EAFE877  apps/web/app/api/lab/reset/route.ts
B6E5578EA4282F20CE2EE7C2BED3C4CD89636C40D95609FC09BE5E1311908FDA  apps/web/app/api/lab/runs/route.ts
3E9BB168A389941730FEA4EF184EFE1FA89DAFB14F8E4C00EF366B8B25B31D82  apps/web/app/api/lab/summary/route.ts
8312DF60B1D63A6965F2102998B78829220B15C2219B0D70A76EAA8EF16F24B3  apps/web/app/laboratorio/loading.tsx
E0BCFEBB4919B4829FD7654696C9252A7117FD02A03BCAE675682E2141894844  apps/web/app/laboratorio/page.tsx
756D6933CC8D41B32950D6334E8AE2B1B9F1AED1658B0BBA152E8F5A847EBD4E  apps/web/app/loading.tsx
B158F16C6C4742E8BE518D092E45CD52B048E53C1AD06BF8CB5FC83327D6C5AB  apps/web/app/pedidos/[id]/page.tsx
26F32FBF4EB7C48DE4BF554CFC3C1273422BF0C6294C3AD6E6A93CA96C077A02  apps/web/app/pedidos/loading.tsx
F4B65B8661E4FFA33D4391D7AF30F69D265440ED838C9F0534B4EAEBBDF49200  apps/web/app/pedidos/page.tsx
397241A1789D1D70092BE015DB457E1DE1A478AC6C14B4D8363ED96AF8E6BF7D  apps/web/app/productos/loading.tsx
2BD5C6D4B57FF9EF31CF8A07ACDAA920F6D63A123DC2CE16E03272441205A62E  apps/web/app/productos/page.tsx
30A7BE05E7FA2BB0544291D6289480E0547BAB062F52591233D1829D8BB452DC  apps/web/components/AppShell.tsx
F09D42C32CB5C5D0BB80E5EAEEA50E98C70F08BAB9A062620F9E82CE40B10EA0  apps/web/components/DashboardClient.tsx
C62FDB8954616F92D9E73F9E1B26CEA8F86EDA48FB1E3CEC3AE80ED0B43233BB  apps/web/components/GuideAttachments.tsx
BE3B73F05808FA02E3CEF7E7890D5313188BBE133BE5B4179C755ED53B057AEE  apps/web/components/LabWorkbench.tsx
0B75DB34E16F8939118EC43A11C6F74E536F98C99F263621ADF84CD11A337087  apps/web/components/ListingRuleForm.tsx
74C830E64461B7969FD768D04E3E37F90F399562B9AD1C5ED5B3B13F39242185  apps/web/components/OrderDetailClient.tsx
AFC4E6B6D20F096718B48B782E0F0368A48B4063031B0126E55FF3FC3F7FA402  apps/web/components/OrdersWorkspace.tsx
AE91A932232A49DC2C320C636DDE3A464E6B6E96889E5BC5DD13630ABE4FCE7C  apps/web/components/ProductsWorkspace.tsx
B2C60AF24AFDCB24BB9827EEC5FF17F384C8C88BA72B0C42227D08146ABE8D29  apps/web/components/StatusBadges.tsx
AEF8CD6C2D2AA6E8749F00C109D6ED724E41E2FCC126509C324989199FD649EA  apps/web/lib/bff-guards.ts
610413DBC93156EBBD81D6B0B95378D0E98F492BD52F2D0A94EA716D14E23825  apps/web/lib/contracts.ts
3C0829E2E992C6296E11A325E3730D792E1B93C4DF974233F19C292997B00166  apps/web/lib/dashboard.test.ts
41A6DD8F9285D90F96CF0EDAADD83ADD60EBE55A3E19482C0DFB1CCDC7460C6B  apps/web/lib/dashboard.ts
73B403417893C9E0A12794BF2591620F5F45A2B1C392CCE3F5EFE32D71B278AF  apps/web/lib/demo-data.test.ts
0F55875A5DD883B0A539CD43ED5A003D409A8A4964FCEC33D851B5580D02E09B  apps/web/lib/demo-data.ts
26EDFB9494F5750C98F628ABEF5C1ED112457E45CB5801BFA0807C0484966DD3  apps/web/lib/format.test.ts
32A3F20D47E95F0F1BC5C0E28DC8E1300F3271ABA7032D2F08F65FF8FC5BFD62  apps/web/lib/format.ts
ED759F7826E009BE9B7AC7D2CADB6E274491A2E17BB6701351D07FAEA24CF0E5  apps/web/lib/lab-client.test.ts
DB9D810A1E9CFF4DF00454909E0D434D18A46F84EEC03716329708431950211A  apps/web/lib/lab-client.ts
C4D06170F621873875B3DEA076E04AB2CB2AB726895773497DF73A791B7C22CB  apps/web/lib/lab-workbench.test.ts
538DF03C43EB29807B4B4FDAF0C4DFBEFFA05AF7DAD2DD87DF8376845CB978A2  apps/web/lib/lab-workbench.ts
15219D3373840C0B7250EBDE41BD6AD72E0A91E31EEF947FC229C7F5BE5099D7  apps/web/lib/order-filters.test.ts
B579B608AFC84196E41217957E5C9DA8D758A00FEC2D2E3D28033F8BC035F80E  apps/web/lib/order-filters.ts
B2FEEC39506BE8484060FBF4C3E9B107946F74A6CCB02E4B5BF866C6CDE4097C  apps/web/lib/product-rules.test.ts
E09767FCEF86EF371FFB50C8302D44981B071D488AC1E17DDEDBD3D6A278E87C  apps/web/lib/product-rules.ts
6BBA6BF604727E147B50E25D07B979E9236E981CD510ED2B600768DD1CC6F3E3  apps/web/lib/rule-validation.test.ts
79A2D57FB38F81DE55BD5A42AE8F2B18828280340ADAC0659322891A22207C6A  apps/web/lib/rule-validation.ts
150A3EDFD2432A06655DF01026C1FCF40664A73D5859B0F9D788D85240B4968C  infrastructure/mock-mercadolibre/guides/sim-listing-1-v1.png
CBDE0D4053175C6DAEFA62156666A6A21A4E51957010BE34D13C590E53E04624  infrastructure/mock-mercadolibre/guides/sim-listing-2-v1.png
2D6F7A0486DF5D2A5F95F7A5857E921191F6E7E77E3BA675E6600A39DF6AD53B  infrastructure/mock-mercadolibre/guides/sim-listing-3-v1.png
61700AF856BA7FF81FCBBE41A201FB447841E7A659076105D30324D2F4DFC2D2  infrastructure/mock-mercadolibre/guides/sim-listing-5-v1.png
57118BE15DFCBDC5A8668B58318593193DB9B5F4204421DC70B023A65E5F7924  infrastructure/mock-mercadolibre/guides/sim-listing-7-v1.png
CC40A8D83B07D7A09AEB3120262E93E212D1F17A859A0DC76C4C119393F6D367  infrastructure/mock-mercadolibre/guides/sim-listing-8-v1.png
3203C0C9528858605A5D6EAB484606D4FF8E7FC26DE7C76ACD027712E7CC96DB  infrastructure/mock-mercadolibre/listing-guides.json
D1B90ECDFFABBE767EE4BDF3E28840EF75A49B76E85721862286A2E620D57CD1  packages/contracts/src/contracts.ts
72C8B40D233230ECA2037D9D0722E862FA8B0E37D8A5DA68D9C218AAC3DDCC4E  packages/contracts/src/demo-data.ts
4CC5E89EFC973EF93107A005028771BEA1AC398ABE0329876D8B72F42D43A682  packages/database/prisma/migrations/202611280002_lab_order/migration.sql
5DFDE9F57E619FFF868EF3A67EDEC9594D2B8587A39CF203218F2085A8CCC61F  packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql
09D632DEF9BEC5160E89770175BC6A3D7228D502039F81C47F937BEE1E6D25F0  packages/database/prisma/migrations/202611290001_lab_contact/migration.sql
46E96EA999357095C7FE07224BE45E9E69934E3DEE6EF2FC710DFC9D690B3CBD  packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql
9FB977AC14DFA4A8EFB357F29CFB58CE69B9982CF3F7F5B19E00C9B993BBF78D  packages/integrations/mercadolibre/automation.mjs
D7860B708510638F14654C59025518E862AAE4407B2152BEC2C682F3BE6030F9  scripts/actualizar-lumaes.bat
6786C37DC262C726A1D4021B52FE3E64F32B3E7B277BD502D2E51F0BA61848DD  scripts/f02-cycles.mjs
A80AA5574861E52568E164885B3796A62DB8A56BDC3DD0DFADE7BE35D8BD0E2D  .dockerignore
DB0F2BD66BA2F15EABB6636489C41C18E833239D3684EB18986C1EFEFCB2F020  .editorconfig
F83A4225143E63523742F51715A7E8FC171C5FFA5A2F570BD5205315E9F2AC61  .gitattributes
2CF8BE6DE8D739EE1B51777120F6BADD5F84DEF558CAABC3E87ABF143812C2C5  .gitignore
30D23AAA5811720602DEC802795CBC172C65BC56EB8C683FC5B12C10DCB05563  .prettierrc.json
D8B02B0A01BAC827840D15A337CFCAFED9461603DC41020A9B25C71C5EC8B39C  AGENTS.md
3531E0CC9C95A4F8A83A93B3A64C2A6D7A7A366D37132D6665EFBC7E147065E0  CHANGELOG.md
4410BCA135B2752B7014B31725A4EBADCB89A1BD9D17D87A8C49774030880A11  README.md
6C7FBE4FC1F9F0CEF98E43F773AB283C7713AC9E212155DBBBBF27483FA20555  apps/api/package.json
955ED6E9725135328EAD0511CFCC8E6608C26422FE7E681EAAD5F4FF883213EC  apps/api/src/main.ts
3080B3B44726334A68150A93441E0E4FD698479D3F366D07096A7D866680ACE7  apps/api/tsconfig.json
0184692D639378423FE5715C844B3E5632A8F6718941E2DC14977379EBA9E4FF  apps/web/app/layout.tsx
00D1024251128320FA76BA0D7F7B0D434D445AA198911C7F33B7A785CFE868BA  apps/web/app/page.tsx
1E83450DC22B37884942457ACCE56E196236CEE9AA36FF27799E275F3E5F12C8  apps/web/app/styles.css
42F2417A1CF85D03A10379DF6333E1E7C49A62D7100FD03E9035E091AF25ADFE  apps/web/next-env.d.ts
2F96D2B2760B19B9D4CA156818E41E9BCF1C0DDBD775B44BC58551D7EE28E280  apps/web/package.json
A88F889CFE137CF7162E3A28FAFFEC8E4E8E88AD61B2CEE451C8E9A8E6D5EDD4  apps/web/postcss.config.mjs
8ED29E02FEE9BA033DB8BCBD21D304941EF56614AC345238DF6A5BEADF72FF71  apps/web/tsconfig.json
03DB4BEE7774B70012E328451588C9A589A5FB99BCC36AA49A0A2E1D3482B144  apps/worker/package.json
00BA18CF771244F399F20E436AACC343A6F0B64BBB3F5E674AC478EC4B0F5925  apps/worker/src/main.ts
10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002  apps/worker/tsconfig.json
2F6F5603C86BB54859CEF5EC4470231A7CD866A6FFC3E5CDC7DD962CF25E3CA9  compose.yaml
6BE22288B1AE4702302D18449FDEBA22E45267580BF20D0904AA47DBB7BD293F  eslint.config.mjs
784C9C1FE5359D41E06F54E42338B5D0D0599992961BADB7CE76299BB38246E8  infrastructure/docker/Dockerfile
3E539D64CF22615D5F6823EFA80163722BE998CCB1CA35A05708F19FA6F6D3E2  infrastructure/docker/compose.simulator.yaml
E8820E0442F8A7ACE1F8D52FFE5F3CDD0924639C6A987045CAA5F385F10CF8FF  infrastructure/docker/compose.testing.yaml
3902E0C19B6BEBBBA828F0D027BCA62B4EE28B2DBFD747720C695B31C0BECEEA  infrastructure/docker/init.sql
6F3E94C45E09562EF3A68A0F23CDB56EA49B82B1136496D25BCBCF079BD91AAD  infrastructure/docker/localhost.mjs
4F4A54D8D4F4798337786A41BD0297CC28FC818B7508288A0DF777BB9444036E  infrastructure/mock-mercadolibre/bruno/Estado.bru
B58E511D1E2DED0BA8F978B254508CBA91B469C45AB8206A65E1AF5CCD3CDDC3  infrastructure/mock-mercadolibre/bruno/Historial.bru
C7458797EB99D082DDF221A6D03235E9F04585F7DF548EF7CA1224CD947FB5C5  infrastructure/mock-mercadolibre/bruno/Permiso.bru
6C9FFA232943D1AF910E965341149F23A21741F617EE73A394F7FA863144B062  infrastructure/mock-mercadolibre/bruno/Solicitudes.bru
9F9BB969DE70B99AFB1D37DCCC0CD32F285BCFAE6F1007231393F855B91103A2  infrastructure/mock-mercadolibre/bruno/Venta.bru
0162EDF757A46AD0A53BFA9B3D4C4DA722F0B3E3F571C2087E89D0FEE0F6E26C  infrastructure/mock-mercadolibre/bruno/bruno.json
D0943495E734D76EEF5589DBBBED49989FEDBBA98815D3C913989F602552B1B3  infrastructure/mock-mercadolibre/bruno/environments/Local.bru
A30E10EBAC49D774B1CC9A22D8C7F4695991780EB7BE72865F690EABCE6D9039  infrastructure/mock-mercadolibre/catalog.json
DC3AA6CCCAADE7D1753F901817869A360AB2B06E9E3DE300B73054D131966380  infrastructure/mock-mercadolibre/lab.mjs
1BE5555378C6B88702278413714D3AF28DDD7F1454C79DFA612FCE3EB35C3DAE  infrastructure/mock-mercadolibre/mappings/info.json
B79E0991BBF48CBCB1F87B1ED538E4C98CF6A13DA80152CEFE6B611A50F8B325  infrastructure/mock-mercadolibre/products.json
D5E93E93B086C4D0B79A7C7A54E70793ECE1210BBD09926C0E46B2C07B88B3D7  package.json
E39A2E370D93643B65A60095727216947AFC3D5E951DA4FE07EE0546A842F9BE  packages/config/package.json
C4832A98D0440EB129E5FC7CC5661F35A005B25DFD6D5C5E4E0B6B7C499D7B82  packages/config/src/index.ts
10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002  packages/config/tsconfig.json
C32A6F9409B06F12E7B8E7F3B153C674BB7E12B7B83A03396A140A4D00F324C9  packages/contracts/package.json
9ED8397F301C856967D76DF5E4D03B4F3A2731B7B255877F49E6A246A1464410  packages/contracts/src/index.ts
10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002  packages/contracts/tsconfig.json
9DED0491445D49F4B2856D7BCFF51B6490A16EB77900BC6F16BA52D8DC7EE577  packages/database/package.json
B039038B3F8F9E3ABDAFB6C2EF34E23DE3B97EEC8DC934E49D7CBFE262B26D45  packages/database/prisma.config.ts
BADD8C8C3E518F0534F13D4552EFDF3D0E81039A062740E74278301428BFD0B6  packages/database/prisma/migrations/202611280001_foundation/migration.sql
E0F301404B533BEA819CAFBC56CA2A9D9BCC2CF97D6350473E3A008F0637CC12  packages/database/prisma/migrations/migration_lock.toml
3D9DD58A48DD60ECF7A20B2B71CD97A11E344EFA96E76C02E4503209970D3206  packages/database/prisma/schema.prisma
E771CEF0F98F52A4CED38348334140076006557F4E68AD948DDE787C6473075E  packages/database/src/index.ts
8F931E1FEC454FBDC05626E3C5148EA7EC90C011A3D21EAD0CBAA5812AC41BEB  packages/database/src/seed.ts
1AB4FF79A5B9ACCD556883A7E8D83C258A5EFE1B18906F979E3801AF21B9F4E9  packages/database/test/foundation.test.ts
10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002  packages/database/tsconfig.json
199D11499494D2396F55B90D96996D498B3FE088C78988FB901A5A8CA5FDAA7C  packages/integrations/mercadolibre/simulated.mts
3D58E0B524B7A8740243C23017383418595E6D80372C0D49A728100540D6CABC  packages/shared/package.json
D339BEAE141ED6D7A022802EB79A2BA2337C47327DE17AE8B32E47FFC2048AB7  packages/shared/src/index.ts
10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002  packages/shared/tsconfig.json
6CC4994E39BE8C1B41F84E1BA68D3FCF8717104D2D1F1C4989CF03E633A732DC  pnpm-lock.yaml
AC546766AC216B6D55049710E32FFA3592E89FD8CD14CC1FD58138B131FE85B8  pnpm-workspace.yaml
8DD49863BB6EC90426C0480991608011C823FD744EDD2957E2295BA21C1B1B76  scripts/fingerprint.sql
7D008ACF8FE8DA4E72E63394678BD7887264F3F7770408262020B9B813362AD7  scripts/manage.ps1
CCD4E4F3ECDC4440A73B12E792A7E3E7BEEDE0FBE1282E0DA4F7E6AEA4CF851A  scripts/simulator.mjs
4573D0C1B07DA37A854EB0207BA21D5A7C375290C3E7AA6734ABF9BE327F9FEE  scripts/verify-restore.ps1
64E23A1FF5C1198C52D32A55EB3D07CCB4B8B742948218C1E008C33149482875  tests/integration/diagnostics.test.ts
4F8D1EDD683EB7191CF455A49F01A46152980FFC534777466A71793896BA7EF0  tsconfig.base.json
~~~

## Escenarios ejecutados

~~~text
PASS A
PASS B
PASS B10
PASS C
PASS D
PASS E
PASS F
PASS G
PASS H
PASS I
PASS J
PASS sale-pending
PASS sale-cancelled
PASS sale-pending-paid
PASS sale-paid-cancelled
PASS sale-missing
PASS sale-incomplete
PASS sale-pack
PASS sale-simultaneous
PASS chat-blocked
PASS chat-window
PASS chat-reason
PASS chat-permission
PASS chat-silence
PASS chat-prior
PASS chat-image
PASS chat-attachment
PASS chat-empty
PASS chat-closed
PASS accepted-lost
PASS not-accepted
PASS event-duplicate
PASS event-reordered
PASS event-delayed
PASS event-lost
PASS event-incomplete
PASS event-missing
PASS event-parallel
PASS event-replay
PASS event-message
PASS event-listing
PASS event-shipment
PASS ship-pending
PASS ship-ready
PASS ship-shipped
PASS ship-cancelled
PASS ship-near
PASS ship-overdue
PASS ship-changed
PASS ship-unavailable
PASS auth-valid
PASS auth-expired
PASS auth-refresh
PASS auth-invalid-refresh
PASS auth-invalid-credentials
PASS auth-forbidden
PASS auth-refresh-error
PASS auth-revoked
PASS fault-400
PASS fault-401
PASS fault-403
PASS fault-404
PASS fault-409
PASS fault-429
PASS fault-500
PASS fault-502
PASS fault-503
PASS fault-504
PASS fault-timeout
PASS fault-disconnect
PASS fault-invalid-json
PASS fault-incomplete
PASS fault-latency
PASS fault-temporary
PASS auto-mixto
PASS guias-mixtas
PASS sin-grabado
PASS guia-ausente
PASS guia-rechazada
~~~
