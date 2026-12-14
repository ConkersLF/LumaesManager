# Inventario de Git

main en af03d919ebf2c024f822c6653e701b27ed6ac449 antes de esta intervención, índice y árbol de trabajo limpios. La referencia local origin/main señalaba ese mismo commit sin consulta remota. Su padre c95fa3e0941f83831c81b635acf64246de0ddcac tenía 397 archivos. Se verificaron los cinco puntos anotados y la conectividad de objetos.

El propietario ya había incorporado 82 altas y 16 modificaciones. El candidato posterior añade una guía y actualiza tres documentos. Frente al checkpoint anterior son 83 altas y 16 modificaciones. No se detectaron rutas pendientes de atribución.

## Clasificación frente a F10.1

M indica modificado y A alta. Las referencias de entrada y entregas se agrupan con su versión. Se conservan los informes históricos de F08.1 y F10.1 ya incorporados por el propietario.

~~~
Documentación  M	CHANGELOG.md
BFF F10.2A  A	apps/api/src/admin-sales.ts
BFF F10.2A  M	apps/api/src/main.ts
BFF F10.2A  M	apps/api/src/market/sales.ts
BFF F10.2A  A	apps/api/test/admin-sales.test.ts
BFF F10.2A  A	apps/web/app/api/admin/[...parts]/route.ts
UI v07–v10  M	apps/web/app/integracion/mercadolibre/page.tsx
UI v07–v10  M	apps/web/app/page.tsx
UI v07–v10  A	apps/web/app/pedidos/contrato/[external]/loading.tsx
UI v07–v10  A	apps/web/app/pedidos/contrato/[external]/page.tsx
UI v07–v10  M	apps/web/app/pedidos/loading.tsx
UI v07–v10  M	apps/web/app/pedidos/page.tsx
UI v07–v10  A	apps/web/components/ContractDashboardClient.tsx
UI v07–v10  A	apps/web/components/ContractOrderDetailClient.tsx
UI v07–v10  A	apps/web/components/ContractSalesView.tsx
UI v07–v10  M	apps/web/components/DashboardClient.tsx
UI v07–v10  A	apps/web/components/DashboardHubClient.tsx
UI v07–v10  A	apps/web/components/IntegrationMonitorClient.tsx
UI v07–v10  M	apps/web/components/MercadoLibreIntegrationClient.tsx
UI v07–v10  A	apps/web/components/MercadoLibreIntegrationHub.tsx
UI v07–v10  A	apps/web/components/PedidosHubClient.tsx
UI v07–v10  M	apps/web/components/StatusBadges.tsx
UI v07–v10  A	apps/web/lib/contract-dashboard.test.ts
UI v07–v10  A	apps/web/lib/contract-dashboard.ts
UI v07–v10  A	apps/web/lib/contract-sales-server.ts
UI v07–v10  A	apps/web/lib/contract-sales.test.ts
UI v07–v10  A	apps/web/lib/contract-sales.ts
UI v07–v10  A	apps/web/lib/integration-monitor.test.ts
UI v07–v10  A	apps/web/lib/integration-monitor.ts
Documentación  A	docs/CONSOLIDACION-F10-2A-1.md
Lanzador  A	docs/GUIA-ARRANQUE-LOCAL.md
Documentación  M	docs/HANDOFF.md
Documentación  M	docs/PROJECT_STATUS.md
Documentación  M	docs/ROADMAP.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/checkpoint-git.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/handoff-f09-f10.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/inventario-repositorio.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/pendientes.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/reconstruccion-limpia.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/regresion-adaptador-comercial.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/regresion-webhooks.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/resultados-pruebas.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/resumen.md
Documentación  A	docs/auditoria/f08-1-checkpoint-adaptador-comercial/revision-seguridad.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/bloqueos-primera-conexion.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/checkpoint-git.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/ensayo-operacion-continua.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/handoff-ui-v07-v08.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/inventario-docker.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/inventario-repositorio.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/pendientes.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/reconstruccion-limpia.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-interruptor-emergencia.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-oauth-transporte.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-webhooks-ventas.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/respaldo-recuperacion.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/resultados-pruebas.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/resumen.md
Documentación  A	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/revision-seguridad.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/arquitectura-bff.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/cambios-implementados.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/contratos-administrativos.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/datos-testing-frontend.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v07-pedidos.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v08-detalle-pedido.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v09-monitoreo.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v10-dashboard.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/inventario-capacidades.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/pendientes.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/resultados-pruebas.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/resumen.md
Documentación  A	docs/auditoria/f10-2a-preparacion-frontend/seguridad-aislamiento.md
Documentación  M	docs/ui-reference/README.md
UI v07–v10  A	docs/ui-reference/v07-pedidos-comerciales/entrada/referencia.html
UI v07–v10  A	docs/ui-reference/v07-pedidos-comerciales/entrada/referencia.png
UI v07–v10  A	docs/ui-reference/v07-pedidos-comerciales/entrada/spec.md
UI v07–v10  A	docs/ui-reference/v07-pedidos-comerciales/entrega-frontend/resumen.md
UI v07–v10  A	docs/ui-reference/v08-detalle-pedido-comercial/entrada/referencia.html
UI v07–v10  A	docs/ui-reference/v08-detalle-pedido-comercial/entrada/referencia.png
UI v07–v10  A	docs/ui-reference/v08-detalle-pedido-comercial/entrada/spec.md
UI v07–v10  A	docs/ui-reference/v08-detalle-pedido-comercial/entrega-frontend/resumen.md
UI v07–v10  A	docs/ui-reference/v09-monitoreo-operativo/entrada/referencia.html
UI v07–v10  A	docs/ui-reference/v09-monitoreo-operativo/entrada/referencia.png
UI v07–v10  A	docs/ui-reference/v09-monitoreo-operativo/entrada/spec.md
UI v07–v10  A	docs/ui-reference/v09-monitoreo-operativo/entrega-frontend/resumen.md
UI v07–v10  A	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/referencia.html
UI v07–v10  A	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/referencia.png
UI v07–v10  A	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/spec.md
UI v07–v10  A	docs/ui-reference/v10-inicio-dashboard-comercial/entrega-frontend/resumen.md
BFF F10.2A  A	packages/contracts/src/admin-sales.ts
BFF F10.2A  M	packages/contracts/src/index.ts
Lanzador  M	scripts/actualizar-lumaes.bat
Testing  A	scripts/frontend-check.cjs
Testing  A	scripts/frontend-data.cjs
Testing  A	scripts/frontend-edge.cjs
Testing  A	scripts/frontend-testing.ps1
Lanzador  A	scripts/local-https.cjs
Lanzador  A	scripts/lumaes-local.ps1
~~~

## Árbol validado

Modo, tipo, identificador de blob Git y ruta. Permite contrastar lockfile, esquema y diez migraciones sin ambigüedad por finales de línea de Windows.

~~~
100644 blob 122d50d10210ea529212a493a973a2c4ffe1fdf0	.dockerignore
100644 blob c8ebc151fdfc8d41a8ea91f5841cb2fc5a104352	.editorconfig
100644 blob 424e1ae4f5a27e9b76b6c07ff35967c2d2dd80f2	.env.example
100644 blob bc8f09cabfc8bd13b52d99b837d96c0b1811fd2f	.gitattributes
100644 blob 9dd5bb4b2905447011999fa300f46b312ec81c81	.gitignore
100644 blob 38bbcbd54767b98ee5b1f27e9e1d5cfdf3c53a15	.prettierrc.json
100644 blob 82987232917060a5b88314a71c259f736a973108	AGENTS.md
100644 blob b25410ba81a67d6f6695315b81f8648ccfc03c50	CHANGELOG.md
100644 blob 5eb2966744dc6de9b223e7d323a26f73fd7816d3	README.md
100644 blob 992a20c9a2cec5584c141adba7f8f6c85ad8a112	apps/api/package.json
100644 blob d1c37f23a317e5cca62cd508a355c7a7c90c749a	apps/api/src/admin-auth.ts
100644 blob 57089db7766d0e7b4ae1571aea80ac2e6c29a2a8	apps/api/src/admin-sales.ts
100644 blob 50d10078d2892a5114eef5cc87229ea007cbfc2b	apps/api/src/inbox-queue.ts
100644 blob 6cf9b66ff96626c34d58fbe92df77bd19dbb3371	apps/api/src/inbox-runner.ts
100644 blob ed0f4c71550c556f8a3594cd55d959ff476aca52	apps/api/src/inbox.ts
100644 blob 32a6b878246b8cd104193db9f6a5244860a14c0b	apps/api/src/lab-order.ts
100644 blob f0070ba98dded23f683cac02e4a54548e1682dce	apps/api/src/lab.ts
100644 blob f3085d3cda158aab5580a31b48aff776376c4a83	apps/api/src/listing-rule.ts
100644 blob 52e6253b1642ecac0adde4894b7fb7950f285889	apps/api/src/main.ts
100644 blob 395c02025283223797cedb776c46550685898a1f	apps/api/src/market/client.ts
100644 blob 47959df54f09f089bf9610593452156a8e41ec50	apps/api/src/market/connection.ts
100644 blob 7526c0aebf2df16f761fb8564fb8748f84932163	apps/api/src/market/network.ts
100644 blob fca7f0cec16284a980ae8fac008496ece1116068	apps/api/src/market/operations.ts
100644 blob 043c8bad3d1aca4ac6b62612f89f279e53b578be	apps/api/src/market/sales.ts
100644 blob 2bb6d44511b473d29b7da9fbad15b3eda019777b	apps/api/src/market/schemas.ts
100644 blob 4dc2a68f839ccf67737bbfa43008ed8ed2703f15	apps/api/src/oauth.ts
100644 blob 0409fc63f4fc9e368e9a2a55c8175cff0aaa0285	apps/api/src/read-job.ts
100644 blob d67e08ed0a4156d031fc6535ba42520e5c50e0ae	apps/api/src/renew.ts
100644 blob 76ee4ae6c9878dd03f8fab8787c4a4d458fe9fe6	apps/api/src/vault.ts
100644 blob 81e53216098db488bd45f6a753241f1be07cf6ac	apps/api/test/admin-outage.test.ts
100644 blob 11674bab2880c82a8a4c9190f94809750a0a293c	apps/api/test/admin-sales.test.ts
100644 blob 89a2642f6b89893debee03570c42839a9694b311	apps/api/test/inbox-crash.mjs
100644 blob af9c473ba669aaec4b279f6b1df5ae3c781d7a89	apps/api/test/inbox.test.ts
100644 blob a6b2d0d095a0a2a028a1b97202b98cd6bf846052	apps/api/test/market.test.ts
100644 blob 2bb0c4c4b7beabe00042af57e5853aa43b81545b	apps/api/test/network.test.ts
100644 blob bf6f7fd2ca650ccbdddb379d171d3a7b547cc451	apps/api/test/oauth.test.ts
100644 blob 73eeb2c7505ee2da8a20cbe991d8b40105f77c6b	apps/api/test/read-job.test.ts
100644 blob f8d8ef787e430eda699b1fb5b6cc62af65a4fd86	apps/api/test/sales.test.ts
100644 blob 62676a776fddd5877d21ea86a84f33ab3aa9b90b	apps/api/test/vault.test.ts
100644 blob d97c42e498b86f9efba215c23604edd73742ecef	apps/api/tsconfig.json
100644 blob 4b877c5b8214310a7db578f9c4f17ecf30a8c602	apps/web/app/api/admin/[...parts]/route.ts
100644 blob cfec6f16cc7aa1fd964df6aa17536e77d000b2cc	apps/web/app/api/auth/[action]/route.ts
100644 blob 08f9fdf3f8e7420f432f5c47f6161d12a7c7505c	apps/web/app/api/lab/guides/[id]/route.ts
100644 blob 55233f0073796ee4e7a53d5413ddb713ddea933e	apps/web/app/api/lab/guides/route.ts
100644 blob 7b76b7c256fd45fa2077fc10324353d4c1b75ddc	apps/web/app/api/lab/listing-rules/route.ts
100644 blob cba20ee3d0fdbd11800e1b1923ef64d1f3e49948	apps/web/app/api/lab/orders/[id]/route.ts
100644 blob e9a61dc85c6f39af21d7e3652189ef346138931f	apps/web/app/api/lab/orders/route.ts
100644 blob 28257e9834d91bb150374abc1a36e80861e1378a	apps/web/app/api/lab/reset/route.ts
100644 blob f13f254db9d36731334a118a69c51c599c984470	apps/web/app/api/lab/runs/route.ts
100644 blob 692af2b9fb7f3b164eba9e5780cbf4ddb04914fb	apps/web/app/api/lab/summary/route.ts
100644 blob 28d29464d9dd9ef1f3ca5b1bfdf8ea3fab403651	apps/web/app/auth/mercadolibre/callback/route.ts
100644 blob 5eab35068cc967c60ed3a9b36228b2762a7b72ad	apps/web/app/auth/mercadolibre/connection/route.ts
100644 blob c5d0e3cf7e8372d7d36ccb1d614d49aba229816c	apps/web/app/auth/mercadolibre/start/route.ts
100644 blob daabeb33fa6c1374e7d0f4c1376cdc2c0284dd57	apps/web/app/integracion/mercadolibre/loading.tsx
100644 blob 98c7306a92f9b1ad122c70a4fd3db7d00a27a713	apps/web/app/integracion/mercadolibre/page.tsx
100644 blob f6edef26051788905c3b7ffd8d7e99b19839f588	apps/web/app/laboratorio/loading.tsx
100644 blob 1cdbfb5c159d32f8c8ef2860a5a44d48bdd5295e	apps/web/app/laboratorio/page.tsx
100644 blob 0738257f238c5822760b4afc81276e92e0f1f683	apps/web/app/layout.tsx
100644 blob f889cbf5c1469e92c3ea12aa2250b3eb7ee17520	apps/web/app/loading.tsx
100644 blob 0be35064de90c1f5f46dce2c866bdddc3cc8c328	apps/web/app/login/login.module.css
100644 blob 84aad0498838185a2f8926ebeac6595d93026bc9	apps/web/app/login/page.tsx
100644 blob 0bdec05b32a5e1dc5c3aa446136b698552536050	apps/web/app/page.tsx
100644 blob 67db3afa7d85454406463e2c0cb7a44ec031f79c	apps/web/app/pedidos/[id]/page.tsx
100644 blob 5c50c946c690bf73d20c59267382c1198a80c5e8	apps/web/app/pedidos/contrato/[external]/loading.tsx
100644 blob fa92a1813f2400b3ba21515bc000e983d160250d	apps/web/app/pedidos/contrato/[external]/page.tsx
100644 blob de3c6fc7f9fd0b8a11286ab9940a96705f90f282	apps/web/app/pedidos/loading.tsx
100644 blob 958266243fda30052c3ca4c66af5e1aa7c6300c5	apps/web/app/pedidos/page.tsx
100644 blob 2c1f807e33e34b2bdf217c0934ed3e45ee99438e	apps/web/app/productos/loading.tsx
100644 blob 933f60ad4639e1005113d73db84559f45b5b2dfd	apps/web/app/productos/page.tsx
100644 blob 9aca4eb6f176c263d659fd361bda71024175aadb	apps/web/app/styles.css
100644 blob b076be45f3c0fd5717b23e8b1ffdf492afbc6467	apps/web/components/AppShell.tsx
100644 blob fded5512f84a95b8540407bd621d147fec96f46e	apps/web/components/ContractDashboardClient.tsx
100644 blob 913ad01ff72f7319928c316d716d259c4a0bb914	apps/web/components/ContractOrderDetailClient.tsx
100644 blob e989b6dd8e65837d869b0925a39df705a5be4e7b	apps/web/components/ContractSalesView.tsx
100644 blob 25fcacaa18abd3b0c33b46902c3040ae09cbc0bf	apps/web/components/DashboardClient.tsx
100644 blob 946a65c36595d9e3d1f8103cbaecf4d9355429df	apps/web/components/DashboardHubClient.tsx
100644 blob 5f229c26758dbdfcbf7218bf7ba8cdd959d7fd70	apps/web/components/GuideAttachments.tsx
100644 blob 6834e78d3ccdb4035b2557d67ac299accfdc9d53	apps/web/components/IntegrationMonitorClient.tsx
100644 blob 5b3b3bedcb30871de0600871d76bf968eb798591	apps/web/components/LabWorkbench.tsx
100644 blob 8fa1b53fc1f6ca381328a83759847bf0d63ced61	apps/web/components/ListingRuleForm.tsx
100644 blob 52dc176fb8571a3ad74feef2e91b85665302b3ff	apps/web/components/MercadoLibreIntegrationClient.tsx
100644 blob 0257818ecc366baa29a3175afc756eb727240479	apps/web/components/MercadoLibreIntegrationHub.tsx
100644 blob a8b9797e46798adb62d644b3312486592ecbfb34	apps/web/components/OrderDetailClient.tsx
100644 blob 92b70c03ad16d06cc019aa6e0e11d1fcc23c6573	apps/web/components/OrdersWorkspace.tsx
100644 blob 25e09363f58a832cee761bd523d4c1a7c5daff86	apps/web/components/PedidosHubClient.tsx
100644 blob b88554179f3abaae7ae23d8a7373dafc3142dbba	apps/web/components/ProductsWorkspace.tsx
100644 blob 423e2d56f1cf9e4c021590d6559204936765bdf6	apps/web/components/StatusBadges.tsx
100644 blob d0b81d7226f78563ced505050a72910a39ec1bcc	apps/web/lib/admin-session.ts
100644 blob 6560cdca8a46970fa6ab9c07c72c5b83410d9114	apps/web/lib/bff-guards.ts
100644 blob d5af2ed14d490bcb77471a12d59e2e68fb4facb1	apps/web/lib/contract-dashboard.test.ts
100644 blob 23092818d3a78dfb40bfd5a313c4bd2f22fa44b3	apps/web/lib/contract-dashboard.ts
100644 blob 6abbe43e92373ab5061a4c1003b1896aa725db33	apps/web/lib/contract-sales-server.ts
100644 blob 6170c880e7df67a286f9d0163a894deaf0802550	apps/web/lib/contract-sales.test.ts
100644 blob e4b9e4f0ad0ef7d697007559d7318c0ce266bd28	apps/web/lib/contract-sales.ts
100644 blob 1216f160f898ef34d6465cbf968d52e9d0094a15	apps/web/lib/contracts.ts
100644 blob 354c46b7da2d24ff575932d4108de0d948bb64e0	apps/web/lib/dashboard.test.ts
100644 blob a1b361f28f028c615332f5578e1411821117ba45	apps/web/lib/dashboard.ts
100644 blob c6cb5ab372f266942848c679520241f7fa98dbda	apps/web/lib/demo-data.test.ts
100644 blob a1434fdddaa78a5f70d98b5d38d17ee8359f3411	apps/web/lib/demo-data.ts
100644 blob c6fdd50291fa17a8619af90e4253d5f1b4ccf0e6	apps/web/lib/format.test.ts
100644 blob c28a924c16b82fbbd50a9bafc05095d29f4568ad	apps/web/lib/format.ts
100644 blob 7ccfe3ca5b953b99dc3e7a40a30ef66b0283d95a	apps/web/lib/integration-monitor.test.ts
100644 blob ea0c4f57bde6eaff0524df48aace2d084af94100	apps/web/lib/integration-monitor.ts
100644 blob 373a7cd078ab32d2746f178a53c1b64a63ee123c	apps/web/lib/isolation.test.ts
100644 blob 7ce4351a6d450b7a3899141a44aa1c017de21e0d	apps/web/lib/lab-client.test.ts
100644 blob ad006ef7c3b256fededdb91e5cbf1d9f588753a0	apps/web/lib/lab-client.ts
100644 blob 4a715e0cbb5b627f670fc60355f300cc5d741d0b	apps/web/lib/lab-workbench.test.ts
100644 blob de5cf8e5fecbe0ea5970537f34a5e184f14f0c64	apps/web/lib/lab-workbench.ts
100644 blob f247ba44886af2b456265054c9645bfad0b225e9	apps/web/lib/ml-integration-server.ts
100644 blob d7802821b3de7f1bc21f49a45b9b774019310fee	apps/web/lib/ml-integration.test.ts
100644 blob 27ff6a7dd07a34b3910718d8a92edd60df91ac67	apps/web/lib/ml-integration.ts
100644 blob d7456262c69694b72d3b07b4f4f7591a68ce4a96	apps/web/lib/oauth.ts
100644 blob 9f7b69e01387aaf0b9ca4eaea37c27686edf8923	apps/web/lib/order-filters.test.ts
100644 blob 398d6be9c08f6806e5a5b3cde3d31a203f73f670	apps/web/lib/order-filters.ts
100644 blob e8a39029ad2ad0500db90bc8632ef39a263936ff	apps/web/lib/product-rules.test.ts
100644 blob ce886902109982b806b4290b285e606ebb087862	apps/web/lib/product-rules.ts
100644 blob 39b943d779b42754b2db3222ef0928d5a5453036	apps/web/lib/rule-validation.test.ts
100644 blob 2b9d7ad3ed930c822ff5b41ec9de18d6b034baf7	apps/web/lib/rule-validation.ts
100644 blob 546e5875a13b407c6051f0c49e426b54875fec5a	apps/web/next-env.d.ts
100644 blob 60087776de0e20329bda72695120d4f5ae7704b5	apps/web/package.json
100644 blob 1817e1b1d8ff16524c8957582e79fe65a4400665	apps/web/postcss.config.mjs
100644 blob 99d2a71210d3ecc2015f5366062be08d26c455c4	apps/web/proxy.ts
100644 blob 372519f08c08e6cb65cc2575894d6022e005481b	apps/web/tsconfig.json
100644 blob 119a60f94b0e23b392d24fe36420fa6fd7ac721f	apps/worker/package.json
100644 blob dfa83680620660cbcd54c0ba1b900bc5091e6569	apps/worker/src/main.ts
100644 blob 16136a7cf062c9bfc476c758b51bf5f616785672	apps/worker/tsconfig.json
100644 blob 6ceccded66ade52ac8c56c27273040b7ded5edf7	compose.yaml
100644 blob ab8ec74d7d683bb33d88f21f5ec1d59db43b1942	docs/ARCHITECTURE.md
100644 blob ed2fb02bbbedcee8ceb6a1baf539c43892239f77	docs/AUTOMATION.md
100644 blob d0ae7823046cbec425ad9ca166fd9af2b7da8c34	docs/CONSOLIDACION-F10-2A-1.md
100644 blob b029f82e30b81a6d79ec5a523ffcf322a94b30ba	docs/DATABASE.md
100644 blob 5d80a79dd8f99441ca0fd280b880c89d324e806e	docs/DEPLOYMENT.md
100644 blob f21f20a49ea2cf63f66a193a82c2fac09c101194	docs/DEVELOPMENT.md
100644 blob d11a7f03660992b8452ff4a55bd7f5b1c81eb2c6	docs/FASE_2.md
100644 blob 59995ae75b48d8c436d28a31b1ee6c7a3ec42bdc	docs/GUIA-ARRANQUE-LOCAL.md
100644 blob 690452b498ccbe6055fd495ebf0716c8e31f3ec9	docs/HANDOFF.md
100644 blob b83087a7127b51fba783dbcb20b4f9a4e130bd02	docs/INTEGRATION_MERCADOLIBRE.md
100644 blob 97b176b03e143e6bb68cabb3db8def3740b2d694	docs/PROJECT_STATUS.md
100644 blob a5600b305266bcec6d47d1f17d362605ab6cd89e	docs/REQUIREMENTS.md
100644 blob 9bab696e86180143d91421030364e19d200e40b4	docs/RISKS.md
100644 blob 81e970eaa606cff6101090bc68972d302aae50e5	docs/ROADMAP.md
100644 blob a372002a5333a3447b2ae5ec8a04584da835d44a	docs/SECURITY.md
100644 blob d3c50a7689ba800bd32d74ee78eea4cab4de8d4f	docs/SIMULATION_SCENARIOS.md
100644 blob cb1093042e6b39d00c2c075809ed7f8c82620083	docs/SIMULATOR.md
100644 blob d29ab9884b3ea2c26cfe515c98ba3054d2358a88	docs/TECH_STACK.md
100644 blob dec6a33d609195cc228c3b995edff5ca6ab53622	docs/TESTING.md
100644 blob 002c392995ab32e81ede141f220d1925f5b5dab8	docs/UI_UX.md
100644 blob 0f5d732bced332685a9be4196a57ef440df44332	docs/auditoria/f01-estado-actual/matriz-funcional.md
100644 blob 638b66969d331ea75536fdee614d761200f9efc0	docs/auditoria/f01-estado-actual/plan-implementacion.md
100644 blob abe25667f4f3a6f4fef995d0719ebc1740a72db1	docs/auditoria/f01-estado-actual/resumen.md
100644 blob d6645f43ad1b47a6867ba6ad14b577be65792049	docs/auditoria/f01-estado-actual/riesgos.md
100644 blob ef7d8212794bea96bcb064dd50b9e33fc3862991	docs/auditoria/f02-1-consolidacion/archivos-a-excluir.md
100644 blob 8b4b3bb245e88c04d0d290cbe3d4326ece16e8c6	docs/auditoria/f02-1-consolidacion/archivos-a-versionar.md
100644 blob 5ce6d411615a0e5b520d468bf6989d4a030de6e3	docs/auditoria/f02-1-consolidacion/plan-checkpoint.md
100644 blob 2fa9a844d0bb8ff2179d04030208cf2881d35068	docs/auditoria/f02-1-consolidacion/resumen.md
100644 blob 5e32cfe27abbfb2f968c72ce9d8d50eb6c121ecc	docs/auditoria/f02-1-consolidacion/revision-seguridad.md
100644 blob 9814b3ba24550e91baf5c62cd30ad3d6b879017b	docs/auditoria/f02-2-checkpoint/checkpoint-git.md
100644 blob 04deb4227386a4367a03130ff80dc8da3a669a0e	docs/auditoria/f02-2-checkpoint/pendientes.md
100644 blob 24c16396dfc8eb1b310a3ff9aabbd7da770702cb	docs/auditoria/f02-2-checkpoint/reconstruccion-limpia.md
100644 blob 740d5b3e9c207431222b5faca923e19ea33ed480	docs/auditoria/f02-2-checkpoint/resultados-pruebas.md
100644 blob 1ba2c973eb8af2955f1fe95a8d114c04d8c3805f	docs/auditoria/f02-2-checkpoint/resumen.md
100644 blob 776e060293deb920d5ff80d3c6dd278bf78a8809	docs/auditoria/f02-2-checkpoint/revision-final-seguridad.md
100644 blob b923d448f9a56686602374104d276206e10881e6	docs/auditoria/f02-estabilizacion/cambios-implementados.md
100644 blob 115e5f596f61119b71b334c7e4278e9bdb46f540	docs/auditoria/f02-estabilizacion/diagnostico-bullmq.md
100644 blob ef036b4f350313bd4e9d7f2e6f38799f4a82caca	docs/auditoria/f02-estabilizacion/inventario-repositorio.md
100644 blob 034c49f63e6ac6d3671fc210c5bc92b68fecd84f	docs/auditoria/f02-estabilizacion/pendientes.md
100644 blob 6d3bf531e16daa2d0bda76766b362a63c634730e	docs/auditoria/f02-estabilizacion/resultados-pruebas.md
100644 blob 63ee405d32f67898775ba6a6ff1a4f69ee16fbc5	docs/auditoria/f02-estabilizacion/resumen.md
100644 blob 704216f9000b2b5145e2dd06e0923b972df20a23	docs/auditoria/f03-aislamiento-ambientes/cambios-implementados.md
100644 blob 5e0e8aed8ca20c56c526efd45ac0d6ce6765df53	docs/auditoria/f03-aislamiento-ambientes/configuracion-docker.md
100644 blob c5318e34c1a80156af0dbc013632c3bd006d6e48	docs/auditoria/f03-aislamiento-ambientes/matriz-ambientes-modos.md
100644 blob cb511e554d8f46d9b29283816c56c7c9992edf14	docs/auditoria/f03-aislamiento-ambientes/pendientes.md
100644 blob 298f4e3ea6c968a258eebc112f6d9d418f2fc83b	docs/auditoria/f03-aislamiento-ambientes/politicas-seguridad.md
100644 blob d4330900564511bb5306d8a9f4ba17752c48a269	docs/auditoria/f03-aislamiento-ambientes/resultados-pruebas.md
100644 blob d36d87cb1732bdad9067b22636fd192422dde11d	docs/auditoria/f03-aislamiento-ambientes/resumen.md
100644 blob 729a0b5578cb0b76d4289f06286805aa7c2f935c	docs/auditoria/f04-1-checkpoint-seguridad/checkpoint-git.md
100644 blob 744a41fe6e88ab27689c63621fbad72cdb20bf83	docs/auditoria/f04-1-checkpoint-seguridad/inventario-repositorio.md
100644 blob c14aef7d7c1a3b19784ce6ff6b7746aabbae709a	docs/auditoria/f04-1-checkpoint-seguridad/pendientes.md
100644 blob 6d5dce7f4bf3dd283da589f93813d457a8bae8a9	docs/auditoria/f04-1-checkpoint-seguridad/plan-actualizacion-local.md
100644 blob 94cd3f5ebc10799fcf54aa776006d1135f7e4d03	docs/auditoria/f04-1-checkpoint-seguridad/reconstruccion-limpia.md
100644 blob 28220a3cd5975340b6c44aa61f8fda3303eff94f	docs/auditoria/f04-1-checkpoint-seguridad/resultados-pruebas.md
100644 blob 2306db422383e17503d69d5d69c1f11f1648bb6c	docs/auditoria/f04-1-checkpoint-seguridad/resumen.md
100644 blob fee51c81ca329e83b9fc8f960ea59fe225dd84bd	docs/auditoria/f04-1-checkpoint-seguridad/revision-seguridad.md
100644 blob b8bdb5f4811233d284cce51bc5b7a77a3bd6fa76	docs/auditoria/f04-autenticacion-administrativa/arquitectura-autenticacion.md
100644 blob 83291c3b0f71fb331c1facd885f19cc4222afe0d	docs/auditoria/f04-autenticacion-administrativa/cambios-implementados.md
100644 blob c463f5eda22a931c65d9506b04dfa2d3cd7fcf73	docs/auditoria/f04-autenticacion-administrativa/capturas/01-escritorio.png
100644 blob 7984de780ae1d82d2eb251b987be4a2dc6507e7d	docs/auditoria/f04-autenticacion-administrativa/capturas/02-portatil.png
100644 blob fa282bb2103c8d1d9f9e96057c7f09e82756607d	docs/auditoria/f04-autenticacion-administrativa/capturas/03-tableta.png
100644 blob 87bd0bd37548562a5a10ba7e2279d5a4340fe9c0	docs/auditoria/f04-autenticacion-administrativa/capturas/04-movil.png
100644 blob b2b737d74683fc865201fad5690daa9263eb585e	docs/auditoria/f04-autenticacion-administrativa/capturas/05-oscuro.png
100644 blob 08f09c9286380915d5f19ca6783b3a95b2be149c	docs/auditoria/f04-autenticacion-administrativa/capturas/06-error.png
100644 blob d93a96f3255bb90896b5d56009f315a4f43cccca	docs/auditoria/f04-autenticacion-administrativa/capturas/07-panel.png
100644 blob 7984de780ae1d82d2eb251b987be4a2dc6507e7d	docs/auditoria/f04-autenticacion-administrativa/capturas/08-cierre.png
100644 blob 62510596a20b12f8c8dce7ec162465bc44d186c7	docs/auditoria/f04-autenticacion-administrativa/matriz-rutas-permisos.md
100644 blob 7b87c13c1db4e2c964ed5f6204a596fdce935309	docs/auditoria/f04-autenticacion-administrativa/migraciones.md
100644 blob 236442288b54c7ef7c7ac8150146a9b0180ee834	docs/auditoria/f04-autenticacion-administrativa/modelo-sesiones.md
100644 blob 619a0c5f03e737759a8882ac1dd0cd8c70c7c9a9	docs/auditoria/f04-autenticacion-administrativa/operacion-administrador.md
100644 blob 45da0bfeae45b957aa9f523a65a53d678ef550f9	docs/auditoria/f04-autenticacion-administrativa/pendientes.md
100644 blob f0056a7459c0c5eec46b05cbe1dcddea6d547970	docs/auditoria/f04-autenticacion-administrativa/resultados-pruebas.md
100644 blob 469acf9c17c8c8ce84b0bd2c9735e4260f01901c	docs/auditoria/f04-autenticacion-administrativa/resumen.md
100644 blob cec836a7c8dd6935033b41f167e555b0d3644c9a	docs/auditoria/f05-oauth-pkce/arquitectura-oauth.md
100644 blob 8c4ae509dc67f6f346c4475829e0d47ecce00491	docs/auditoria/f05-oauth-pkce/cambios-implementados.md
100644 blob 17d411e825ef6d80c2273c6c963f3eb7ae407e17	docs/auditoria/f05-oauth-pkce/configuracion-ambientes.md
100644 blob a695776e64d3f0fbc510e7649f2145da42d5d3c2	docs/auditoria/f05-oauth-pkce/contrato-custodia-tokens.md
100644 blob 80302660785cab82e0e29cc6348037de49c8d987	docs/auditoria/f05-oauth-pkce/flujo-authorization-code.md
100644 blob 659456fc57ec52c3826db040e00ba6dee693d922	docs/auditoria/f05-oauth-pkce/pendientes.md
100644 blob 9030909bf3fe154308df0b3150005f6c19a95ffa	docs/auditoria/f05-oauth-pkce/politicas-pkce-state.md
100644 blob 4b8d69216ccf6c9e6aedc903ec4155907ba35969	docs/auditoria/f05-oauth-pkce/resultados-pruebas.md
100644 blob 3ced6f9714190ccb60c65099c334cbaf604980fe	docs/auditoria/f05-oauth-pkce/resumen.md
100644 blob 252997dee13756b75ea5c6792432980b74553146	docs/auditoria/f05-oauth-pkce/seguridad-callback.md
100644 blob 82f1a20fe8a1fd7cd9fccde66e7215f1c63bed37	docs/auditoria/f06-1-checkpoint-integracion-oauth/checkpoint-git.md
100644 blob 69a413657f41ba2bf6c88782b08b550c597c2600	docs/auditoria/f06-1-checkpoint-integracion-oauth/handoff-ui-v06.md
100644 blob 72ad1770576bd66be174c9e1a2de2f51f9d7e543	docs/auditoria/f06-1-checkpoint-integracion-oauth/inventario-repositorio.md
100644 blob 61f72a257b63d7f2cf3e08d06cc24e8c89acc3c2	docs/auditoria/f06-1-checkpoint-integracion-oauth/pendientes.md
100644 blob 82882cd55654a735aaea679f31e715b2e1c0441c	docs/auditoria/f06-1-checkpoint-integracion-oauth/reconstruccion-limpia.md
100644 blob df3a28d6dcbf70709cc40e03851aa9c5706c51c7	docs/auditoria/f06-1-checkpoint-integracion-oauth/regresion-oauth-custodia.md
100644 blob 1363318ccc4d873b4bb6b9df7188c937f88f2aa4	docs/auditoria/f06-1-checkpoint-integracion-oauth/resolucion-criterio-oauth.md
100644 blob d0b6763e2238e6204a12223d7f10d90bfa69cb77	docs/auditoria/f06-1-checkpoint-integracion-oauth/resultados-pruebas.md
100644 blob e67acb14ee1ad0a23378e85b2b8b9be3712c90db	docs/auditoria/f06-1-checkpoint-integracion-oauth/resumen.md
100644 blob 4901e6624db99010395e0155d658c8242d6a3683	docs/auditoria/f06-1-checkpoint-integracion-oauth/revision-seguridad.md
100644 blob 99cd4a702913ce5ea3fefc0e813b7cd8509a193d	docs/auditoria/f06-custodia-renovacion-tokens/arquitectura-custodia.md
100644 blob d97470072b6926e96d964b62d50e933a4bf99267	docs/auditoria/f06-custodia-renovacion-tokens/cambios-implementados.md
100644 blob d14cc020e9d0af9a4c359772e4e3cea4736b8b27	docs/auditoria/f06-custodia-renovacion-tokens/concurrencia-recuperacion.md
100644 blob ffb686d504a6c32b34a279ebde432f41d893e273	docs/auditoria/f06-custodia-renovacion-tokens/configuracion-ambientes.md
100644 blob 48a75e2fdf25e9de482f1e91f380d8a8f16b8519	docs/auditoria/f06-custodia-renovacion-tokens/contrato-ui-v06.md
100644 blob 25626029011771c0f4541a7c827465947beda0da	docs/auditoria/f06-custodia-renovacion-tokens/flujo-renovacion.md
100644 blob 13cb429b5ddca575950b9df40d407432451abd90	docs/auditoria/f06-custodia-renovacion-tokens/gestion-rotacion-claves.md
100644 blob c14c37287548c6e538898672314e66f68838168d	docs/auditoria/f06-custodia-renovacion-tokens/maquina-estados.md
100644 blob 2abc69889fa8afcaed4d765618f915b2d53de4f9	docs/auditoria/f06-custodia-renovacion-tokens/migraciones.md
100644 blob dbdbc1d79976a62963d5e98974076b89712d04c3	docs/auditoria/f06-custodia-renovacion-tokens/modelo-persistencia.md
100644 blob 3f1424194f62452a282125ef5ed86a06527d9d1e	docs/auditoria/f06-custodia-renovacion-tokens/pendientes.md
100644 blob 98f418a857e35c0a116edddba723979117000e36	docs/auditoria/f06-custodia-renovacion-tokens/politicas-cifrado.md
100644 blob a3f9187ecd937b6446c3a6361c67d7701a392313	docs/auditoria/f06-custodia-renovacion-tokens/resultados-pruebas.md
100644 blob 2b174ed8c0f94f918f980fb429d5a60bf1cbc2d2	docs/auditoria/f06-custodia-renovacion-tokens/resumen.md
100644 blob b1f3408e3d4c93ee0e57a194be2106bcf03fb5cb	docs/auditoria/f07-recepcion-durable-webhooks/arquitectura-webhooks.md
100644 blob 60cd4fdca34eb738f30da65b8a25db173c4b56db	docs/auditoria/f07-recepcion-durable-webhooks/cambios-implementados.md
100644 blob 8684be09a4655d94a75a3b91b95ef5ecc35f7bfc	docs/auditoria/f07-recepcion-durable-webhooks/contrato-notificaciones.md
100644 blob 00ad638db14f5ab7a37ea7e7224720c6ef258873	docs/auditoria/f07-recepcion-durable-webhooks/idempotencia-concurrencia.md
100644 blob 8dd5e395f6ee5b15db9be0f75c7a9b85a3747ef5	docs/auditoria/f07-recepcion-durable-webhooks/migraciones.md
100644 blob c6e8217c75fea2f128ece8f6b79507deabda8ff0	docs/auditoria/f07-recepcion-durable-webhooks/modelo-persistencia.md
100644 blob 37245765920915e8da96b63acc9530bac0bbfd56	docs/auditoria/f07-recepcion-durable-webhooks/outbox-despachador.md
100644 blob 6e290a379f008f96f2feb673878c4f4e1298abac	docs/auditoria/f07-recepcion-durable-webhooks/pendientes.md
100644 blob 76f9957d637e83f03c42aed784db63c4bfb55742	docs/auditoria/f07-recepcion-durable-webhooks/recuperacion-fallos.md
100644 blob 7aa4eb47e3df813767b7234361014834c96efa91	docs/auditoria/f07-recepcion-durable-webhooks/resultados-pruebas.md
100644 blob cfe493b66910365d4e4a3c52e3a6874fe0a87fd0	docs/auditoria/f07-recepcion-durable-webhooks/resultados-rendimiento.md
100644 blob 666a1a57247f02fda9281ebe70d72dbf89dbb0ae	docs/auditoria/f07-recepcion-durable-webhooks/resumen.md
100644 blob 0458c965f0dc2f93f274d1f17bf67558339be70f	docs/auditoria/f07-recepcion-durable-webhooks/seguridad-webhooks.md
100644 blob 2962f2f5bc798fd54abd9aa5318a21b465aac1c1	docs/auditoria/f08-1-checkpoint-adaptador-comercial/checkpoint-git.md
100644 blob 8f1ac22c35799e0984f42679886e3d4afb1602b0	docs/auditoria/f08-1-checkpoint-adaptador-comercial/handoff-f09-f10.md
100644 blob 7e674d172ed6b8c578a0fe21955ca0b5294279b7	docs/auditoria/f08-1-checkpoint-adaptador-comercial/inventario-repositorio.md
100644 blob f714523fb67b58969c1b1e9f193a813ef512daf5	docs/auditoria/f08-1-checkpoint-adaptador-comercial/pendientes.md
100644 blob 63086ddf79d30fe249137628c91949795a6954f3	docs/auditoria/f08-1-checkpoint-adaptador-comercial/reconstruccion-limpia.md
100644 blob ab9169a67c767efb5eb1ae6342070ab7e8571454	docs/auditoria/f08-1-checkpoint-adaptador-comercial/regresion-adaptador-comercial.md
100644 blob 4c811aafdcc0027f1052b95f0813ee8e64920f84	docs/auditoria/f08-1-checkpoint-adaptador-comercial/regresion-webhooks.md
100644 blob 9326f30202009a5f893607e564c7bcf3292f3ed4	docs/auditoria/f08-1-checkpoint-adaptador-comercial/resultados-pruebas.md
100644 blob 10b17246adb6d901c03331035988a52c2fb9a864	docs/auditoria/f08-1-checkpoint-adaptador-comercial/resumen.md
100644 blob f494f20d4b2136989645598ce7b87c89b7017d57	docs/auditoria/f08-1-checkpoint-adaptador-comercial/revision-seguridad.md
100644 blob e10a0d815a4fe5897f293795fa54d4b1a2262e1c	docs/auditoria/f08-adaptador-mercadolibre/arquitectura-adaptador.md
100644 blob a7b822693166981e794c77ecc8c5f93744495163	docs/auditoria/f08-adaptador-mercadolibre/cambios-implementados.md
100644 blob e1e20bdd78de604de3e5636b6e5972f997109d34	docs/auditoria/f08-adaptador-mercadolibre/cliente-http.md
100644 blob 4501bb4557762eb2346eb0d12b38adac488e0ea4	docs/auditoria/f08-adaptador-mercadolibre/handoff-f09-f10.md
100644 blob e1f724ec72b58dc0301823912a7b13b242f4a7e5	docs/auditoria/f08-adaptador-mercadolibre/matriz-endpoints-permisos.md
100644 blob 8ea972c56e280cefb24bed61a585cd6864b7a654	docs/auditoria/f08-adaptador-mercadolibre/migraciones.md
100644 blob c80f0b12823679ab28ab3385a075f7f60ddf776f	docs/auditoria/f08-adaptador-mercadolibre/modelo-conexiones-comerciales.md
100644 blob abc59906d73dfdad2724d8370fb8b1487f683d53	docs/auditoria/f08-adaptador-mercadolibre/notificaciones-perdidas.md
100644 blob 8793aeadc323fc7f237ae71f3554045d52b9442c	docs/auditoria/f08-adaptador-mercadolibre/oauth-custodia-comercial.md
100644 blob 9cd215777ddf8ac158e620e2fa314058a4b0f707	docs/auditoria/f08-adaptador-mercadolibre/pendientes.md
100644 blob 9ad1ce475d3934a2df8d321ae6e8c8da99be1606	docs/auditoria/f08-adaptador-mercadolibre/politicas-lectura-monitoreo.md
100644 blob 14500e317a0f255991c8f8f8b9cae4e6edf4e730	docs/auditoria/f08-adaptador-mercadolibre/resultados-pruebas.md
100644 blob bc6556c515cd45357ffb8afbc41c5b5de79a74f1	docs/auditoria/f08-adaptador-mercadolibre/resumen.md
100644 blob 91f11537e0973e9ad296f406b45a1aeb96f6233f	docs/auditoria/f08-adaptador-mercadolibre/seguridad-activacion.md
100644 blob 1073f977770303eaff0bc417605eca7bf4ee2dc4	docs/auditoria/f08-adaptador-mercadolibre/validacion-respuestas.md
100644 blob 271c3f4f22a0d015f8b946f13e4622f1569d5cfb	docs/auditoria/f09-procesamiento-sincronizacion-ventas/arquitectura-procesamiento.md
100644 blob 72f46ae9cbd497757334ec4177a0d49a6ffb629b	docs/auditoria/f09-procesamiento-sincronizacion-ventas/cambios-implementados.md
100644 blob 0740e07c8fffa9ad7314b2f675ef068b1c7d7e7f	docs/auditoria/f09-procesamiento-sincronizacion-ventas/contrato-diagnostico.md
100644 blob 0e51108fc10598f70208f2cd1544078270f48b9f	docs/auditoria/f09-procesamiento-sincronizacion-ventas/contrato-personalizacion.md
100644 blob 702a5d89aaf548b37f6f7f09f4a2a11f79f20caa	docs/auditoria/f09-procesamiento-sincronizacion-ventas/cursores-conciliacion.md
100644 blob 327be961eef3f009221336742fa414a27241f87d	docs/auditoria/f09-procesamiento-sincronizacion-ventas/handoff-f10.md
100644 blob 0a3c2d59fef9829829352515cc45aedcd2526837	docs/auditoria/f09-procesamiento-sincronizacion-ventas/idempotencia-concurrencia.md
100644 blob fbaa44c9cd2edafa4de577ea9c8261689a48867f	docs/auditoria/f09-procesamiento-sincronizacion-ventas/migraciones.md
100644 blob a2d5a8cb47e1e387db6c4c1546f3d20719854773	docs/auditoria/f09-procesamiento-sincronizacion-ventas/modelo-comercial-ventas.md
100644 blob 3a4af6a16c17120d31098ea52ca7f8610de20a38	docs/auditoria/f09-procesamiento-sincronizacion-ventas/modelo-lineas-paquetes-envios.md
100644 blob fa8729f1e88a018b557b472c6a534e5115159f71	docs/auditoria/f09-procesamiento-sincronizacion-ventas/normalizacion-estados.md
100644 blob 9bc77cb86f5acf95e4272ae3e390ada64b68a64e	docs/auditoria/f09-procesamiento-sincronizacion-ventas/outbox-procesamiento.md
100644 blob e28b9f61333eaa84c375c88aeb4e3527dca40735	docs/auditoria/f09-procesamiento-sincronizacion-ventas/pendientes.md
100644 blob 1624429b50bd83effe4ec8f6bc8a4f59c1551f12	docs/auditoria/f09-procesamiento-sincronizacion-ventas/receptor-comercial-durable.md
100644 blob dae4928a5cf930f66852443dbb4e9b68a08e003f	docs/auditoria/f09-procesamiento-sincronizacion-ventas/recuperacion-notificaciones.md
100644 blob 5fb1a48e15b3ac20baa5361492cf106a966a2eb4	docs/auditoria/f09-procesamiento-sincronizacion-ventas/resultados-pruebas.md
100644 blob 4412ec5f17332263fa13944972b5f5fc0b78707b	docs/auditoria/f09-procesamiento-sincronizacion-ventas/resumen.md
100644 blob efc0ed4dc80e7073225a2e1bee042520e5832efa	docs/auditoria/f09-procesamiento-sincronizacion-ventas/seguridad-aislamiento.md
100644 blob 4ce9cb08dcaa58c3a137336cd793762862316d7f	docs/auditoria/f09-procesamiento-sincronizacion-ventas/sincronizacion-paginada.md
100644 blob ff00ce81c074949d36a15a906442018f28b27c79	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/bloqueos-primera-conexion.md
100644 blob d9e18e28dfbec6fd617ab0ba5ddee892ff55ef12	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/checkpoint-git.md
100644 blob 60607663394feea430cb91a1a9321be004924d66	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/ensayo-operacion-continua.md
100644 blob 84b5dafff7b5e2a230b38b7113be2df67b91f14c	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/handoff-ui-v07-v08.md
100644 blob 60e0a5ab90e138bbf27629049ad19ffba8185023	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/inventario-docker.md
100644 blob 2fb0f4392f8d85586e0793364dade1619b08b864	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/inventario-repositorio.md
100644 blob bd75aa37865c40e432cb85f4e296c3cb0285eb9b	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/pendientes.md
100644 blob 64bb884fa4bcedd9d4fcb8f197b995531b2d2db8	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/reconstruccion-limpia.md
100644 blob 3102ea54158483ffb0ce5861e4da2359e971a919	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-interruptor-emergencia.md
100644 blob d095c0939827848c289d6bb5f84750a085849a4a	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-oauth-transporte.md
100644 blob 8b444da26f12c8d662559b28b2a6ea702f38def5	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/regresion-webhooks-ventas.md
100644 blob fb5b8b261ce1aa666f98fb14761f4a5d9b3ed104	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/respaldo-recuperacion.md
100644 blob 1913b1b26c06623a61f17e62efc52f24ccb8e503	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/resultados-pruebas.md
100644 blob 8b621ba668d8b042e376ea804c63a58de2c24d88	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/resumen.md
100644 blob d29ca86464204031db729e740c02d554560702b1	docs/auditoria/f10-1-checkpoint-monitoreo-comercial/revision-seguridad.md
100644 blob 6cb830c9a116bd19de4ed40b10f85931654d4cfb	docs/auditoria/f10-2a-preparacion-frontend/arquitectura-bff.md
100644 blob 7e2bb66e6b9e74c42ab8bb6447060ad7a8896afd	docs/auditoria/f10-2a-preparacion-frontend/cambios-implementados.md
100644 blob 9374bca0d3471d7b6a5a10a23e13cb0c8ffe3662	docs/auditoria/f10-2a-preparacion-frontend/contratos-administrativos.md
100644 blob f1b8d323f13083f28dd392e03345f3ce4b3f3b4d	docs/auditoria/f10-2a-preparacion-frontend/datos-testing-frontend.md
100644 blob efb54e0d4706f350a3658785f1f9fbac73b7fc5c	docs/auditoria/f10-2a-preparacion-frontend/guia-entorno-antigravity.md
100644 blob 8b92ad654720d17ccfa7a04e013b57c7b208ae8b	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v07-pedidos.md
100644 blob cf940c0bed79025140e6c702fc8335b77ea970f3	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v08-detalle-pedido.md
100644 blob 078c711a287a356a17956696749e966f2fb3ac01	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v09-monitoreo.md
100644 blob 858d336b703e1ccd4009f4d315393c12cd5f0089	docs/auditoria/f10-2a-preparacion-frontend/handoff-ui-v10-dashboard.md
100644 blob 3bb2294d415bde2e723b16f313809cd6a40847df	docs/auditoria/f10-2a-preparacion-frontend/inventario-capacidades.md
100644 blob a1fd0507c3d9df68e174eca66ae1bf573053a58f	docs/auditoria/f10-2a-preparacion-frontend/pendientes.md
100644 blob aec2b886d296a01ae8a51e3de93ac5d272e9b08d	docs/auditoria/f10-2a-preparacion-frontend/resultados-pruebas.md
100644 blob 906dd02bf25c920a278c134075707863abc5df39	docs/auditoria/f10-2a-preparacion-frontend/resumen.md
100644 blob 0916ffb5b30eb5c17cb2f623a61a2f6f38682f14	docs/auditoria/f10-2a-preparacion-frontend/seguridad-aislamiento.md
100644 blob 3a5a6b6e6863f17d7d43a88e4fe6a01287e07ec9	docs/auditoria/f10-integracion-monitoreo/alta-comercial.md
100644 blob 9fd09e1804d9b03b1339bbae537498be879fddc4	docs/auditoria/f10-integracion-monitoreo/arquitectura-integracion.md
100644 blob 3c3e19790c5e00d9deb55a0ef34ab274959456e7	docs/auditoria/f10-integracion-monitoreo/cambios-implementados.md
100644 blob 0e4edad9bcff979658b853ef1cb997af3e168fcd	docs/auditoria/f10-integracion-monitoreo/conciliacion-recuperacion.md
100644 blob ad50ffc3317188143fb506fb3321821c46051f6c	docs/auditoria/f10-integracion-monitoreo/contrato-diagnostico.md
100644 blob e6e6751fb6967b666e800f2eccf4e6c2b223a90d	docs/auditoria/f10-integracion-monitoreo/contrato-ventas.md
100644 blob 8df05d3cb1e66df5fbd401cd221bf811edf8220b	docs/auditoria/f10-integracion-monitoreo/custodia-renew-comercial.md
100644 blob 214959e525f0a4013a69df79947a2170f16ce23d	docs/auditoria/f10-integracion-monitoreo/gestion-secretos.md
100644 blob 1a81a92ff5764ea051f8c1b03cc31d8d029bf9ca	docs/auditoria/f10-integracion-monitoreo/handoff-ui-v07.md
100644 blob 89f2ea2d5988dc5153bc84fb67eb2e0323d30a8e	docs/auditoria/f10-integracion-monitoreo/infraestructura-despliegue.md
100644 blob 9183fbac1df702c55ade548b26da6ab7320c99d7	docs/auditoria/f10-integracion-monitoreo/interruptor-emergencia.md
100644 blob 52fe91c61a26b8016d91c852966b062625aa3c56	docs/auditoria/f10-integracion-monitoreo/inventario-bloqueos.md
100644 blob 3889c6354fe5574fe599264e197fd39be145ee96	docs/auditoria/f10-integracion-monitoreo/migraciones.md
100644 blob 0d9e90c147e1ab9f72655133c9c81879b6bad5f9	docs/auditoria/f10-integracion-monitoreo/modo-monitoreo.md
100644 blob 00b26e93dd30302b9f69121cbbae346ec550cccc	docs/auditoria/f10-integracion-monitoreo/monitoreo-alertas.md
100644 blob b0dd5331dfcfdc50db7904893b20a830dd999fb3	docs/auditoria/f10-integracion-monitoreo/oauth-subdominios.md
100644 blob 735cd4d103f98f4dd18b23d096709e4ff25230cd	docs/auditoria/f10-integracion-monitoreo/pendientes.md
100644 blob 48d25b7e1385d103bb369795f33546d6125ad2f9	docs/auditoria/f10-integracion-monitoreo/politica-capacidades.md
100644 blob 458dccd6a1aefbb1485ec974be87a9639aa95a7e	docs/auditoria/f10-integracion-monitoreo/procedimiento-primera-conexion.md
100644 blob ccdfbbdfa47550eeaeb129b3507cf34edc1e924f	docs/auditoria/f10-integracion-monitoreo/programacion-sincronizacion.md
100644 blob fb27640783b907cfc6412a8456193c152d2bfb6b	docs/auditoria/f10-integracion-monitoreo/receptor-comercial.md
100644 blob 54a08a53d500f6430fdc90a855cd1a60266bdd61	docs/auditoria/f10-integracion-monitoreo/respaldo-recuperacion.md
100644 blob eff044a6a253802d9315ce8587e3caaea5a26a37	docs/auditoria/f10-integracion-monitoreo/resultados-pruebas.md
100644 blob 39dcd1754806d2c0a2db2ed603fb8be690085382	docs/auditoria/f10-integracion-monitoreo/resumen.md
100644 blob 2b7e4b8b203337b038fde4cc474dc0628047515a	docs/auditoria/f10-integracion-monitoreo/servicios-operativos.md
100644 blob e8302c92caa6e3f123972750503630234cb80a42	docs/auditoria/f10-integracion-monitoreo/transporte-https.md
100644 blob 4e85a0f6e6f48063e44d4df58b291f0d1a3f5164	docs/decisions/ADR.md
100644 blob 08552c4487c97d2751d4accc1625e83d71ef6429	docs/diagrams/ARQUITECTURA.md
100644 blob d6f8fc420a1681b0bfde22904b59b41c0e5e4e33	docs/handoff/ALTA_REGLAS.md
100644 blob d3b6f47ac592fab4234fabc88160d10b82667154	docs/handoff/FRONTEND.md
100644 blob 84b2526cd228072131ed468cc6eb40fad248c711	docs/handoff/GUIAS_FRONTEND.md
100644 blob 3eabb521a5b668d950c98b957bb60ac59785a76a	docs/handoff/VERIFICACION.md
100644 blob 57a4f4ac9ff78831fc326e099e3db6a8b2870c7a	docs/ui-reference/README.md
100644 blob d335ba57f568c4edf77821cecd2b6ea7153c1d2f	docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.html
100644 blob bf630260d6ffb5cc132c94729e39d19e21b81fe1	docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.png
100644 blob 86455e8f6b2ed4c6300491cabd7fef3134c66c4c	docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/resumen.md
100644 blob 147a7854703f977ff70038bee33b31e12dc619d7	docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.html
100644 blob bf90c570afc69b1b4be0c760de81c5736db19ffd	docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.png
100644 blob ddb04259a2868cde7cdd9f96bcf629b759d3128b	docs/ui-reference/v02-pedidos-refinamiento/entrada/spec.md
100644 blob 3dabe01c32ff7f14336b3774fea58a4f4f2e5be3	docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/resumen.md
100644 blob 45eb9541c5411d24a682b5ef4d4c1e253327a4cd	docs/ui-reference/v03-inicio-dashboard/entrada/referencia.html
100644 blob 7a8384b52c5cc50cc8fcbec8be6fcc4299a8d75e	docs/ui-reference/v03-inicio-dashboard/entrada/referencia.png
100644 blob 0e951774be5f4384ffbfe74f75bbe9bd462781aa	docs/ui-reference/v03-inicio-dashboard/entrada/spec.md
100644 blob 3732e828f77d3e07acec5a7712dfc434efba7787	docs/ui-reference/v03-inicio-dashboard/entrega-frontend/resumen.md
100644 blob a2dfd7352d3d598896efab6fce4b27e2372ae5a7	docs/ui-reference/v04-productos-reglas/entrada/referencia.html
100644 blob 84240247e9e28316074cc5b254baf21c3e5dc302	docs/ui-reference/v04-productos-reglas/entrada/referencia.png
100644 blob ca13ec87f74ca811b890de50b1a09b59414d5c7e	docs/ui-reference/v04-productos-reglas/entrada/spec.md
100644 blob a851b2aaf694a5e98f2e030ecb3c86eaec49161f	docs/ui-reference/v04-productos-reglas/entrega-frontend/resumen.md
100644 blob 3790f31ebfd4d42fd42eff9924a6f6bbcd7a6999	docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.html
100644 blob fe8599d3b2b03c442c8cf8cbbb42a239045c5913	docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.png
100644 blob 1c2c8ccaa1910d465e88522334a7943a0f1e3ebd	docs/ui-reference/v05-laboratorio-simulacion/entrada/spec.md
100644 blob 401faac7791878f694522ab67e1ece393429da9e	docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/resumen.md
100644 blob 08ae7d173926d235c6051ba600c4bdeeeee212e4	docs/ui-reference/v06-integracion-mercadolibre/entrada/referencia.html
100644 blob 124a475cbe993631906fa6c1a5504e50ffcb89ed	docs/ui-reference/v06-integracion-mercadolibre/entrada/referencia.png
100644 blob 9c96b3ed9e78b3727e74fbf81302e9e4a53f1d5c	docs/ui-reference/v06-integracion-mercadolibre/entrada/spec.md
100644 blob 2abfaac5128ca625e50ccec0a15f3353163619f1	docs/ui-reference/v06-integracion-mercadolibre/entrega-frontend/resumen.md
100644 blob 364983bdcf89ccfe66118e79e26007f94ef41e21	docs/ui-reference/v07-pedidos-comerciales/entrada/referencia.html
100644 blob 59d8f0752992c4c10e9759d9fa738d963325485b	docs/ui-reference/v07-pedidos-comerciales/entrada/referencia.png
100644 blob 0f2c6a65312aa39dda6d3ad8f2b70b84a80c3959	docs/ui-reference/v07-pedidos-comerciales/entrada/spec.md
100644 blob 471dca0d52951114b8a7a53ccf475731fc638691	docs/ui-reference/v07-pedidos-comerciales/entrega-frontend/resumen.md
100644 blob 6a0cc1f500775e0edacfd6811463c9e591a9aa22	docs/ui-reference/v08-detalle-pedido-comercial/entrada/referencia.html
100644 blob b2b0fb514263eeb620106be6f4e3c566b815764c	docs/ui-reference/v08-detalle-pedido-comercial/entrada/referencia.png
100644 blob 4d2d40ea305be9f7486e4b3f05afe22bf446fae6	docs/ui-reference/v08-detalle-pedido-comercial/entrada/spec.md
100644 blob d95a78ee8d57dea8c97b8c79e18172a51e716fac	docs/ui-reference/v08-detalle-pedido-comercial/entrega-frontend/resumen.md
100644 blob 47c79f4837507c9d8e5e66d64a9f6d1e7daab147	docs/ui-reference/v09-monitoreo-operativo/entrada/referencia.html
100644 blob 1335f99514f518c587ec9671a6169288b1f9549f	docs/ui-reference/v09-monitoreo-operativo/entrada/referencia.png
100644 blob 9491adb41842ee928a07603175088a3dc0d92b8d	docs/ui-reference/v09-monitoreo-operativo/entrada/spec.md
100644 blob 823c23b94fa3f15bacfc2ff1d4de103c0519622c	docs/ui-reference/v09-monitoreo-operativo/entrega-frontend/resumen.md
100644 blob 6d292c38862054bd2e8e749f3083ac0a984d38af	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/referencia.html
100644 blob 861f98ffeeecc559d183c4ca0a5823aa6d731efb	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/referencia.png
100644 blob b66cfd6d78a1eacd1c2575cda59dad32e74db43a	docs/ui-reference/v10-inicio-dashboard-comercial/entrada/spec.md
100644 blob aede08f289df982e16917534c3f92498210024f7	docs/ui-reference/v10-inicio-dashboard-comercial/entrega-frontend/resumen.md
100644 blob 0d8e30780cf22cb2cb6eb79ca1508c22f8400ed8	eslint.config.mjs
100644 blob 018ec96cdbe1e534f71b2f000635d8d6ba2f48e0	infrastructure/docker/Dockerfile
100644 blob 679b2995498406165cba429de8d25c94cb90ab24	infrastructure/docker/Dockerfile.monitor
100644 blob ae00579f6dacf2c5ba6a5851a0459f2f34fcef27	infrastructure/docker/compose.inbox.yaml
100644 blob 858cc6819a27061419f5e95058df5698237ae396	infrastructure/docker/compose.oauth.yaml
100644 blob 1850678b0cab6e609702dbf95e2d31e3fce3caf8	infrastructure/docker/compose.simulator.yaml
100644 blob 94e0e1f922c6efdc31d2b52207730bb3a61532a7	infrastructure/docker/compose.testing.yaml
100644 blob af8820e924244706c6932d3ff2e81d5c2f1e2cdf	infrastructure/docker/compose.vault.yaml
100644 blob 47287c92d686a045123b1d6f2de6c4b5e765f994	infrastructure/docker/init.sql
100644 blob 9551e4607b7f2754ba8a08180ca659e00bec90c0	infrastructure/docker/localhost.mjs
100644 blob 9f78c2eb0d0040ee4ecced19085e5aea4bda99dd	infrastructure/mock-mercadolibre/bruno/Estado.bru
100644 blob a42f691cb24761ed80412eb3806c6155be89a666	infrastructure/mock-mercadolibre/bruno/Historial.bru
100644 blob f3328563b6610a45f3bcb24878bb1c6fc378da6e	infrastructure/mock-mercadolibre/bruno/Permiso.bru
100644 blob 65952e343a2823adedcf96e491bd7b3d486905c6	infrastructure/mock-mercadolibre/bruno/Solicitudes.bru
100644 blob 03328ce2d20ddafa12dfa6b024c9d5f56d4ec25e	infrastructure/mock-mercadolibre/bruno/Venta.bru
100644 blob 9d4cea7ac221a99b23591301f8d6f12d8f067e7c	infrastructure/mock-mercadolibre/bruno/bruno.json
100644 blob a7760c37f6ab6b8399eb872aa50d0b60b70b4d84	infrastructure/mock-mercadolibre/bruno/environments/Local.bru
100644 blob d67c5912bc5676f2711571d15f742168d90d0894	infrastructure/mock-mercadolibre/catalog.json
100644 blob cc1da4b155ca023a22a4999c25f0ca36aa44f25b	infrastructure/mock-mercadolibre/guides/sim-listing-1-v1.png
100644 blob 8be17560248ec7ac828dba240fd350313ab67cd8	infrastructure/mock-mercadolibre/guides/sim-listing-2-v1.png
100644 blob 54bd7c04cd10f6ecfd46d0b9ab04f063f8a46e5b	infrastructure/mock-mercadolibre/guides/sim-listing-3-v1.png
100644 blob 97ef8e557baa432fd508917b6027fd6622a93621	infrastructure/mock-mercadolibre/guides/sim-listing-5-v1.png
100644 blob 4d9c4f59867cdf7e83a9e719b3fdad05d88be9e7	infrastructure/mock-mercadolibre/guides/sim-listing-7-v1.png
100644 blob 11f8a30ee3c7f6520d5344761a5df098189f3e51	infrastructure/mock-mercadolibre/guides/sim-listing-8-v1.png
100644 blob 595bda1598ec842b78fb2a4c2e94291cd688d46c	infrastructure/mock-mercadolibre/lab.mjs
100644 blob 032956e4daea6bc7c569dfc4926f3bb0b9bbd8a8	infrastructure/mock-mercadolibre/listing-guides.json
100644 blob 2c41ab837e2a43b70dda8a601ff6d5559bcf9aec	infrastructure/mock-mercadolibre/mappings/info.json
100644 blob a4125708301f4c0c7edfe09a0c5722bf3b5957f2	infrastructure/mock-mercadolibre/products.json
100644 blob b8b4db79c18c3534250363717d96e968c57844d8	infrastructure/oauth/provider.mjs
100644 blob f8dc67c892ff6916332728bef5f152fabfe5bfaf	package.json
100644 blob 2a18fee38bc922ecf9981e250af98e5baf6a90a7	packages/config/package.json
100644 blob 41c963f9409270bebb77f89036ebef48fca560db	packages/config/src/index.ts
100644 blob 93b00013642d73b425a5190a27312fdea06034f3	packages/config/test/policy.test.ts
100644 blob 16136a7cf062c9bfc476c758b51bf5f616785672	packages/config/tsconfig.json
100644 blob 2511f4516e790dd612008d1a94cc82f7fd38f188	packages/contracts/package.json
100644 blob 3ed32fe86bf45740d8abf0d0c6355e1c5385cd69	packages/contracts/src/admin-sales.ts
100644 blob f6ba959d736448bead0658852b0988b4b7d23af4	packages/contracts/src/contracts.ts
100644 blob 3043ea914e1b49b2bd82f40f58c1724916018c61	packages/contracts/src/demo-data.ts
100644 blob f6af13872e6e5a0cdcb648706627f7fbb98a11a4	packages/contracts/src/index.ts
100644 blob 16136a7cf062c9bfc476c758b51bf5f616785672	packages/contracts/tsconfig.json
100644 blob d2d7186f8cc051a58264b4f682586c25251fa5a6	packages/database/package.json
100644 blob 447385ae50cd6ed15e7beb6fbf0696676cab16a8	packages/database/prisma.config.ts
100644 blob 2a9024613ba626d5bcc96cab5f0473a595b5c6a0	packages/database/prisma/migrations/202611280001_foundation/migration.sql
100644 blob a7bc14825cae7e581415466e2de7a08553adf796	packages/database/prisma/migrations/202611280002_lab_order/migration.sql
100644 blob 7c8f1ea1500db9a8c18fb68a4ac240948bbd5efa	packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql
100644 blob 73b9e3d1eb71386afe86124511ad7678cd313e8c	packages/database/prisma/migrations/202611290001_lab_contact/migration.sql
100644 blob a5d05304eef7dcc4590f4ec0bb963ddc80fc5859	packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql
100644 blob 8b7a0bd7862aad5c200672cadaf2f2a5c4c06cb6	packages/database/prisma/migrations/202612110001_admin_auth/migration.sql
100644 blob 8c6d36999fbba263030a67e10729c84aa02c2d9e	packages/database/prisma/migrations/202612120001_fixture_vault/migration.sql
100644 blob 36a45d5e80f2b3e7e839701fda24fa2ad9c5385e	packages/database/prisma/migrations/202612120002_fixture_inbox/migration.sql
100644 blob 2a5f5a0de058649162a3b78dfc659379f504d0f9	packages/database/prisma/migrations/202612120003_market_connections/migration.sql
100644 blob 0f1e76f9b628454a9d4fe324c04393f842f0dd27	packages/database/prisma/migrations/202612120004_sales/migration.sql
100644 blob 991d646188ffacb84c6fb98312d2fb62958c4095	packages/database/prisma/migrations/migration_lock.toml
100644 blob 5b0f4952738d2d9b9b7a672c54b6a2217c09e2cf	packages/database/prisma/schema.prisma
100644 blob 70c95ada63539af765010437ec9470bf7e17158c	packages/database/src/admin-cli.ts
100644 blob bef3ffeb4e7fa01786031913b726f557db1ea35d	packages/database/src/admin.ts
100644 blob a43f13201540030cbc0c2d172ffd56b96c5940ed	packages/database/src/index.ts
100644 blob 6dc24971719ceeccb73fb8b9065a88911364572f	packages/database/src/seed.ts
100644 blob 5c038d326778ba9eda02fce02fcf163422635b58	packages/database/test/foundation.test.ts
100644 blob 16136a7cf062c9bfc476c758b51bf5f616785672	packages/database/tsconfig.json
100644 blob ad1f274570a989c782b251e9963a4957265c3926	packages/integrations/mercadolibre/automation.mjs
100644 blob 164e726ebd8f9dc6bb69c882676669f8d1dcdc51	packages/integrations/mercadolibre/simulated.mts
100644 blob 136de5752593b594c1855822166a1ddf7065341b	packages/shared/package.json
100644 blob 0cc268087ae99f501a7ef7208192a81d180aeb4b	packages/shared/src/index.ts
100644 blob 16136a7cf062c9bfc476c758b51bf5f616785672	packages/shared/tsconfig.json
100644 blob 418c385c778ea758385b4387add4d8a1973e84e8	pnpm-lock.yaml
100644 blob bf3205e1ad610643337b01fd0457c7f3c4248fb3	pnpm-workspace.yaml
100644 blob e71548c1f2093b94fb3af0413bdde42fbf4bdc2a	scripts/actualizar-lumaes.bat
100644 blob 08dca96cc32c945e5534d87b29b7a07654f76e99	scripts/check-dockerignore.mjs
100644 blob c23bbdefbf14f8042b99c08401b40b9a19c220dd	scripts/f02-cycles.mjs
100644 blob f657d5e49047dd8ce3c7a948dd1d976ed14ab189	scripts/f05-browser.cjs
100644 blob 62c8c1ceeab16450837689327f4c58a92cd8e948	scripts/f07-check.cjs
100644 blob 8b5d822933dceacc56acc51bddf141b35b35cd8d	scripts/fingerprint.sql
100644 blob 3224bb6c446829cf688f70f053fdfe4f8bf99647	scripts/frontend-check.cjs
100644 blob 4dca3c2695d8754fb106a4c3491bcd8448a4faf7	scripts/frontend-data.cjs
100644 blob c585d38b4f49947021fdbe9e85031f88dbd7d74e	scripts/frontend-edge.cjs
100644 blob c787799fce7d77358c615d30847d4b13eb9cb26d	scripts/frontend-testing.ps1
100644 blob 92ef43ab341cab522daed97d3202a09c31d684b6	scripts/local-https.cjs
100644 blob 7aae202025803c970ea11d0a711543a05decf21b	scripts/lumaes-local.ps1
100644 blob a3bb0726ce7b9defd3e4f246919fda4bd72252e6	scripts/manage.ps1
100644 blob 5ecf84afefbbf55c3f4743a5793030e2e597f5df	scripts/monitor.cjs
100644 blob 1bea7f68b5937205e5f525b2d3bde6cf28282283	scripts/quarantine-restore.sql
100644 blob 12b7d6ddb8bcae9f3e8f9cd910284e171ef765de	scripts/simulator.mjs
100644 blob a313f6c4c58f0c18fc76830362ac86971f3f6c4b	scripts/verify-restore.ps1
100644 blob 52aa2b48a376b496f5c8c310100c0cb2bfe9b732	tests/integration/admin-fixture.ts
100644 blob 3eff9006e8282da3ed36a119eda2caf6815165cc	tests/integration/admin.test.ts
100644 blob a6e1fd979c65406fa797d89feecad9312917ef70	tests/integration/diagnostics.test.ts
100644 blob e6313a8e8982c03c13e4d538a40b39d6c2931085	tsconfig.base.json
~~~
