# Selección explícita para revisión

La tabla contiene el árbol completo propuesto. Base significa conservar lo ya registrado, M conservar una modificación local y N incorporar una ruta nueva. Las huellas SHA-256 corresponden a bytes locales antes de cualquier normalización Git. Se identifican por ruta los cinco documentos de esta entrega sin autoasignarles huellas. No usar la tabla como instrucción de staging automático.

## Dependencias que deben permanecer juntas

- Incluir el lockfile pnpm, manifiestos por paquete, configuración del workspace y TypeScript, ESLint y Dockerfile. Los tsconfig idénticos tienen rutas de resolución distintas. No deduplicarlos.
- Conservar páginas, rutas BFF de Next, librerías, componentes, estilos y pruebas web v01–v05. El paquete contracts requiere index, contracts y demo-data. No versionar dist.
- Incluir controladores y proyección de laboratorio, validador de reglas, lector read-job, worker, config, shared, database, seed y pruebas. El worker y el API dependen de módulos dinámicos externos al build habitual.
- Montar packages/integrations/mercadolibre en /adapter e infrastructure/mock-mercadolibre en /lab en modo lectura. Mantener automation.mjs, simulated.mts, lab.mjs, inventario, catálogo, reglas, seis guías PNG, mappings y diagnóstico Bruno. El perfil de simulación necesita los dos overlays en el orden del plan.
- Mantener schema.prisma y migration_lock.toml con las cinco migraciones. Foundation está registrada. Las otras cuatro siguen sin seguimiento. Ninguna se regenera.
- Mantener referencias originales HTML y PNG, especificaciones disponibles desde v02, resúmenes de las cinco entregas y documentación técnica. v01 carece de spec.md separado. Las capturas de salida quedan en archivo local, por lo que las referencias relativas a esas evidencias requerirán el archivo histórico.

## Manifiesto

| Estado | Clase | Ruta | SHA-256 local |
|---|---|---|---|
| Base | Docker | .dockerignore | A80AA5574861E52568E164885B3796A62DB8A56BDC3DD0DFADE7BE35D8BD0E2D |
| Base | Configuración y herramientas | .editorconfig | DB0F2BD66BA2F15EABB6636489C41C18E833239D3684EB18986C1EFEFCB2F020 |
| Base | Configuración y herramientas | .env.example | 8155E3772FE59B2788C8A429C4A7365E31C76F1C622D85A76EB73A1F23300D48 |
| Base | Configuración y herramientas | .gitattributes | F83A4225143E63523742F51715A7E8FC171C5FFA5A2F570BD5205315E9F2AC61 |
| Base | Configuración y herramientas | .gitignore | 2CF8BE6DE8D739EE1B51777120F6BADD5F84DEF558CAABC3E87ABF143812C2C5 |
| Base | Configuración y herramientas | .prettierrc.json | 30D23AAA5811720602DEC802795CBC172C65BC56EB8C683FC5B12C10DCB05563 |
| Base | Documentación técnica | AGENTS.md | D8B02B0A01BAC827840D15A337CFCAFED9461603DC41020A9B25C71C5EC8B39C |
| M | Configuración y herramientas | apps/api/package.json | 6C7FBE4FC1F9F0CEF98E43F773AB283C7713AC9E212155DBBBBF27483FA20555 |
| N | Código fuente | apps/api/src/lab-order.ts | 8B1E53B551C7EDD575244ED615CB0FD97AF8051E86F339B9E6C3FF7C193A470C |
| N | Código fuente | apps/api/src/lab.ts | A6715FF76C5C86FE5D5B25950E9AAA787C627AE0CF9CA075BCD15431F8B15B30 |
| N | Código fuente | apps/api/src/listing-rule.ts | ACC8D83F8EE12B886CC829467FA421A9A32C816D3EED01BD87C2CAAA6FEC8D6A |
| M | Código fuente | apps/api/src/main.ts | 955ED6E9725135328EAD0511CFCC8E6608C26422FE7E681EAAD5F4FF883213EC |
| N | Código fuente | apps/api/src/read-job.ts | 839E3753668D9F16157644EAD913AA0BEF7A3ED24317659FE0A487D2D2B85AE6 |
| N | Pruebas automatizadas | apps/api/test/read-job.test.ts | 0E35E7EFA98D4C5F2E78A3BBEFACE97AD89728CD8AB95315B638C494310DC052 |
| Base | Configuración y herramientas | apps/api/tsconfig.json | 3080B3B44726334A68150A93441E0E4FD698479D3F366D07096A7D866680ACE7 |
| N | Código fuente | apps/web/app/api/lab/guides/[id]/route.ts | 536FEEC7F7322CF46CD48575FB811090F8869A5A6EC20980BD027C83BB9ECBF0 |
| N | Código fuente | apps/web/app/api/lab/guides/route.ts | 2900E3007E923872B50D5C7C93409B67676B1157537C05B38CD1EE6FB0C110DC |
| N | Código fuente | apps/web/app/api/lab/listing-rules/route.ts | 57763E3025E4909E430980DC8A5A6C27C7E52BD04EFADDB4BC945A6F638A0935 |
| N | Código fuente | apps/web/app/api/lab/orders/[id]/route.ts | 3C33240317AD9E7AB4B7C13C755BF54D894CE54F4F885FF6F320E6CC859735DB |
| N | Código fuente | apps/web/app/api/lab/orders/route.ts | 762F745312854B9E01556323168797715952F6EB09ACE2175E9C9413E09CF071 |
| N | Código fuente | apps/web/app/api/lab/reset/route.ts | EBD1CC01931F396C8A663027036EAD86471D17FB1067AFADF79142B57EAFE877 |
| N | Código fuente | apps/web/app/api/lab/runs/route.ts | B6E5578EA4282F20CE2EE7C2BED3C4CD89636C40D95609FC09BE5E1311908FDA |
| N | Código fuente | apps/web/app/api/lab/summary/route.ts | 3E9BB168A389941730FEA4EF184EFE1FA89DAFB14F8E4C00EF366B8B25B31D82 |
| N | Código fuente | apps/web/app/laboratorio/loading.tsx | 8312DF60B1D63A6965F2102998B78829220B15C2219B0D70A76EAA8EF16F24B3 |
| N | Código fuente | apps/web/app/laboratorio/page.tsx | E0BCFEBB4919B4829FD7654696C9252A7117FD02A03BCAE675682E2141894844 |
| M | Código fuente | apps/web/app/layout.tsx | 0184692D639378423FE5715C844B3E5632A8F6718941E2DC14977379EBA9E4FF |
| N | Código fuente | apps/web/app/loading.tsx | 756D6933CC8D41B32950D6334E8AE2B1B9F1AED1658B0BBA152E8F5A847EBD4E |
| M | Código fuente | apps/web/app/page.tsx | 00D1024251128320FA76BA0D7F7B0D434D445AA198911C7F33B7A785CFE868BA |
| N | Código fuente | apps/web/app/pedidos/[id]/page.tsx | B158F16C6C4742E8BE518D092E45CD52B048E53C1AD06BF8CB5FC83327D6C5AB |
| N | Código fuente | apps/web/app/pedidos/loading.tsx | 26F32FBF4EB7C48DE4BF554CFC3C1273422BF0C6294C3AD6E6A93CA96C077A02 |
| N | Código fuente | apps/web/app/pedidos/page.tsx | F4B65B8661E4FFA33D4391D7AF30F69D265440ED838C9F0534B4EAEBBDF49200 |
| N | Código fuente | apps/web/app/productos/loading.tsx | 397241A1789D1D70092BE015DB457E1DE1A478AC6C14B4D8363ED96AF8E6BF7D |
| N | Código fuente | apps/web/app/productos/page.tsx | 2BD5C6D4B57FF9EF31CF8A07ACDAA920F6D63A123DC2CE16E03272441205A62E |
| M | Código fuente | apps/web/app/styles.css | 1E83450DC22B37884942457ACCE56E196236CEE9AA36FF27799E275F3E5F12C8 |
| N | Código fuente | apps/web/components/AppShell.tsx | 30A7BE05E7FA2BB0544291D6289480E0547BAB062F52591233D1829D8BB452DC |
| N | Código fuente | apps/web/components/DashboardClient.tsx | F09D42C32CB5C5D0BB80E5EAEEA50E98C70F08BAB9A062620F9E82CE40B10EA0 |
| N | Código fuente | apps/web/components/GuideAttachments.tsx | C62FDB8954616F92D9E73F9E1B26CEA8F86EDA48FB1E3CEC3AE80ED0B43233BB |
| N | Código fuente | apps/web/components/LabWorkbench.tsx | BE3B73F05808FA02E3CEF7E7890D5313188BBE133BE5B4179C755ED53B057AEE |
| N | Código fuente | apps/web/components/ListingRuleForm.tsx | 0B75DB34E16F8939118EC43A11C6F74E536F98C99F263621ADF84CD11A337087 |
| N | Código fuente | apps/web/components/OrderDetailClient.tsx | 74C830E64461B7969FD768D04E3E37F90F399562B9AD1C5ED5B3B13F39242185 |
| N | Código fuente | apps/web/components/OrdersWorkspace.tsx | AFC4E6B6D20F096718B48B782E0F0368A48B4063031B0126E55FF3FC3F7FA402 |
| N | Código fuente | apps/web/components/ProductsWorkspace.tsx | AE91A932232A49DC2C320C636DDE3A464E6B6E96889E5BC5DD13630ABE4FCE7C |
| N | Código fuente | apps/web/components/StatusBadges.tsx | B2C60AF24AFDCB24BB9827EEC5FF17F384C8C88BA72B0C42227D08146ABE8D29 |
| N | Código fuente | apps/web/lib/bff-guards.ts | AEF8CD6C2D2AA6E8749F00C109D6ED724E41E2FCC126509C324989199FD649EA |
| N | Código fuente | apps/web/lib/contracts.ts | 610413DBC93156EBBD81D6B0B95378D0E98F492BD52F2D0A94EA716D14E23825 |
| N | Pruebas automatizadas | apps/web/lib/dashboard.test.ts | 3C0829E2E992C6296E11A325E3730D792E1B93C4DF974233F19C292997B00166 |
| N | Código fuente | apps/web/lib/dashboard.ts | 41A6DD8F9285D90F96CF0EDAADD83ADD60EBE55A3E19482C0DFB1CCDC7460C6B |
| N | Pruebas automatizadas | apps/web/lib/demo-data.test.ts | 73B403417893C9E0A12794BF2591620F5F45A2B1C392CCE3F5EFE32D71B278AF |
| N | Código fuente | apps/web/lib/demo-data.ts | 0F55875A5DD883B0A539CD43ED5A003D409A8A4964FCEC33D851B5580D02E09B |
| N | Pruebas automatizadas | apps/web/lib/format.test.ts | 26EDFB9494F5750C98F628ABEF5C1ED112457E45CB5801BFA0807C0484966DD3 |
| N | Código fuente | apps/web/lib/format.ts | 32A3F20D47E95F0F1BC5C0E28DC8E1300F3271ABA7032D2F08F65FF8FC5BFD62 |
| N | Pruebas automatizadas | apps/web/lib/lab-client.test.ts | ED759F7826E009BE9B7AC7D2CADB6E274491A2E17BB6701351D07FAEA24CF0E5 |
| N | Código fuente | apps/web/lib/lab-client.ts | DB9D810A1E9CFF4DF00454909E0D434D18A46F84EEC03716329708431950211A |
| N | Pruebas automatizadas | apps/web/lib/lab-workbench.test.ts | C4D06170F621873875B3DEA076E04AB2CB2AB726895773497DF73A791B7C22CB |
| N | Código fuente | apps/web/lib/lab-workbench.ts | 538DF03C43EB29807B4B4FDAF0C4DFBEFFA05AF7DAD2DD87DF8376845CB978A2 |
| N | Pruebas automatizadas | apps/web/lib/order-filters.test.ts | 15219D3373840C0B7250EBDE41BD6AD72E0A91E31EEF947FC229C7F5BE5099D7 |
| N | Código fuente | apps/web/lib/order-filters.ts | B579B608AFC84196E41217957E5C9DA8D758A00FEC2D2E3D28033F8BC035F80E |
| N | Pruebas automatizadas | apps/web/lib/product-rules.test.ts | B2FEEC39506BE8484060FBF4C3E9B107946F74A6CCB02E4B5BF866C6CDE4097C |
| N | Código fuente | apps/web/lib/product-rules.ts | E09767FCEF86EF371FFB50C8302D44981B071D488AC1E17DDEDBD3D6A278E87C |
| N | Pruebas automatizadas | apps/web/lib/rule-validation.test.ts | 6BBA6BF604727E147B50E25D07B979E9236E981CD510ED2B600768DD1CC6F3E3 |
| N | Código fuente | apps/web/lib/rule-validation.ts | 79A2D57FB38F81DE55BD5A42AE8F2B18828280340ADAC0659322891A22207C6A |
| Base | Configuración y herramientas | apps/web/next-env.d.ts | 42F2417A1CF85D03A10379DF6333E1E7C49A62D7100FD03E9035E091AF25ADFE |
| Base | Configuración y herramientas | apps/web/package.json | 2F96D2B2760B19B9D4CA156818E41E9BCF1C0DDBD775B44BC58551D7EE28E280 |
| Base | Configuración y herramientas | apps/web/postcss.config.mjs | A88F889CFE137CF7162E3A28FAFFEC8E4E8E88AD61B2CEE451C8E9A8E6D5EDD4 |
| Base | Configuración y herramientas | apps/web/tsconfig.json | 8ED29E02FEE9BA033DB8BCBD21D304941EF56614AC345238DF6A5BEADF72FF71 |
| M | Configuración y herramientas | apps/worker/package.json | 03DB4BEE7774B70012E328451588C9A589A5FB99BCC36AA49A0A2E1D3482B144 |
| M | Código fuente | apps/worker/src/main.ts | 00BA18CF771244F399F20E436AACC343A6F0B64BBB3F5E674AC478EC4B0F5925 |
| Base | Configuración y herramientas | apps/worker/tsconfig.json | 10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002 |
| M | Documentación técnica | CHANGELOG.md | 77106212AF93DDFE44BE4CD11046379911D3D2E384B58E954CB6477DD8802711 |
| Base | Docker | compose.yaml | 2F6F5603C86BB54859CEF5EC4470231A7CD866A6FFC3E5CDC7DD962CF25E3CA9 |
| Base | Documentación técnica | docs/ARCHITECTURE.md | 6BA82FCB39E3515B040D1F24EA2A207F270FF34FA2810A9640360784D8E2CF6D |
| N | Documentación técnica | docs/auditoria/f01-estado-actual/matriz-funcional.md | 3BB1F733714857C583F37444FC294B049916A469CB989CA4F7553A82BDF425C9 |
| N | Documentación técnica | docs/auditoria/f01-estado-actual/plan-implementacion.md | CD183C52F1D740E0F609BAD6C89D16660DB12E6FC91E10140A002CA56FD276E0 |
| N | Documentación técnica | docs/auditoria/f01-estado-actual/resumen.md | 87D33D9D4B1DEDDFF58CB08159C5146AA32E32CC18D6B5ED63CDCC70C9E916B0 |
| N | Documentación técnica | docs/auditoria/f01-estado-actual/riesgos.md | 2D06CFAFE138377ABA2D632E7DD03FF366C58DC2EFFEA7E1EE475CADA756C5DE |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/cambios-implementados.md | 3313D2B46833F2328CC6BF44B3207FF53C1E63E2BAD5FBE5CB30F4C34B91C9C8 |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/diagnostico-bullmq.md | C969E3DFDFEDF500193B950E5639016840055B90CCAA5F8EEE3E905A37E4ED2F |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/inventario-repositorio.md | DFFF7501207AEA17E891FCE3567A84A4D5FCD7CC167F90C0FEFDF3C78E153FDD |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/pendientes.md | 07DC54AC2BDD27C8EFC9CB62BE9DC49AA246A57780551F9B5B21652B97869DC4 |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/resultados-pruebas.md | 640419F2B7EC9CE30BA569D4AFD5EB266ED229188FB61DBE95C8E04E79DB4E79 |
| N | Documentación técnica | docs/auditoria/f02-estabilizacion/resumen.md | B0AF8AB511A92F440BF52D68D8C980720F2BFF50B16870EA6666DB4AC5B37EEB |
| M | Documentación técnica | docs/AUTOMATION.md | 643D5EDD2980D57D171BFF0BDC1B1B750830DCE34F598A32F00930D8B6EAC22F |
| M | Documentación técnica | docs/DATABASE.md | 9A0BAF58D3E27531E71FB41840C501FC688698B9A0DD7E5EF3363148AC4725C3 |
| Base | Documentación técnica | docs/decisions/ADR.md | CB32359FAA8314979E9BE55D1ABDDDDFD2F2847169F1D2706EF446837A827F9F |
| Base | Documentación técnica | docs/DEPLOYMENT.md | 4CE5C368D2BF3B246742104A892BCD584CAD625D27A28E63B9DE7CC8DDDD5B3B |
| Base | Documentación técnica | docs/DEVELOPMENT.md | E7619A3B0C4A4A7B74CA90523F49174241D898695BDF2DE1C643E212F6542B2C |
| Base | Documentación técnica | docs/diagrams/ARQUITECTURA.md | 0CE889F840F8DE45EF740F81BDCFC0457552AA5B7C3481F149EE11AF649573BC |
| Base | Documentación técnica | docs/FASE_2.md | CCBF21372CCB40322B27AD82F05C960AEAB51005A92DA64A23C98A51A0FAFCC9 |
| M | Documentación técnica | docs/HANDOFF.md | 338CC7B0DD487562EC86214837E59FAAF0F9610A32B84B9541D9FF8084C142CA |
| N | Documentación técnica | docs/handoff/ALTA_REGLAS.md | AC4B304F3537C65A02415DDFCD463AB56E5720ED371286C503548C3E0C29A7B8 |
| Base | Documentación técnica | docs/handoff/FRONTEND.md | 67BB4C6DB1DA21920759A9BFBB2317A899F0FA41EAFF5B9A8E42854C9D2BF597 |
| N | Documentación técnica | docs/handoff/GUIAS_FRONTEND.md | 3218F22EBBBDCACA0323A5A1F2B4C727C03A0EA891D0A4C2050944C245FF8782 |
| Base | Documentación técnica | docs/handoff/VERIFICACION.md | 95135148EC1B01E66EA5BB30E9C85956984A62E29103EF252DBFA03FA1A215BB |
| Base | Documentación técnica | docs/INTEGRATION_MERCADOLIBRE.md | 89659B4D20B2F11CE780AF205E63B10B582CBE41DC02EF246B1E628F616B7A19 |
| M | Documentación técnica | docs/PROJECT_STATUS.md | 0B80BF4D1A5F0FD0117495C1A0D76D6846166F780FCC841947C6348D09AB7F36 |
| Base | Documentación técnica | docs/REQUIREMENTS.md | D4E763596013F68F49C22BEF764ACDDE670FED5829F775442640F198D5B66F9F |
| Base | Documentación técnica | docs/RISKS.md | 6ED82C5618E1F4040AF24B73DD662C3212C9AE5CBA023064195FF1D6734FCA5B |
| Base | Documentación técnica | docs/ROADMAP.md | 36C36C5F8F271C8594018D8D6E105FFCE606D04D81D16C1E8BEB78146A0F3B42 |
| Base | Documentación técnica | docs/SECURITY.md | AA6DC5354276073B8D7AA3682AD91EF925EF7638FCE98F09EF5DD112DD06650A |
| Base | Documentación técnica | docs/SIMULATION_SCENARIOS.md | A77BA5BF834160179C4625D66DB06C6E24E98899FCEBC0C889D6767267238253 |
| Base | Documentación técnica | docs/SIMULATOR.md | 6624D6A0EC066FC6CE491890DEF20C2EA5407117A449359C94E00917F8295E70 |
| Base | Documentación técnica | docs/TECH_STACK.md | FF94C6C03C1F74335114C969AEA000B750E0A81A8C39EC43051BCC8EABF4CAE8 |
| Base | Documentación técnica | docs/TESTING.md | 0641FDBD050D52635A19C28BFFE23A034C4927254AEB9297BD1FCCAC5E886FAA |
| Base | Documentación técnica | docs/UI_UX.md | F51A5A1C314641F9E1F162A5C151E402693E9C9FCD5FC831CE3391E58F97B998 |
| N | Referencia UI/UX | docs/ui-reference/README.md | C7A1D0130AAFB0322696CED99486A01C4527D8E7B9EB83DB51C6FC446D2965D7 |
| N | Referencia UI/UX | docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.html | 4531B3C391A06EE6777933E19A2414CB008B455CE0E0F1BCA81296193AE7CE79 |
| N | Referencia UI/UX | docs/ui-reference/v01-pedidos-bandeja/entrada/Lumaes_Manager_Pedidos_Referencia.png | 4D20265EFA2CF4374EE84C2B91988747E604A5DA32482E36F03050EE25013F90 |
| N | Referencia UI/UX | docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/resumen.md | DE42AFCA6606138754170466EB818EA27D02485AE4E8CB04F9A13D633A103503 |
| N | Referencia UI/UX | docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.html | C721A24AEE8C930393C3D2A0FE41AA0CCE66EB1F442AD88FAE9F99AAF71677A5 |
| N | Referencia UI/UX | docs/ui-reference/v02-pedidos-refinamiento/entrada/referencia.png | 1D48673494BE7B92D71F3BF7032521395DFDAB9C36BB8F1EDCF8D2DCD3E36166 |
| N | Referencia UI/UX | docs/ui-reference/v02-pedidos-refinamiento/entrada/spec.md | 7DFE0F5F68CCCAE6A0C0194648955F72A5FC9653B00C4AB6DD493EF111AB3F8A |
| N | Referencia UI/UX | docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/resumen.md | 3849F371DFBCCF1E5942A475382A436149249B56898C645870131C068D123737 |
| N | Referencia UI/UX | docs/ui-reference/v03-inicio-dashboard/entrada/referencia.html | D61D2A9251959405E3596152910E2DEDC9A6853B69977CB6B30B5BEADEBA0CCA |
| N | Referencia UI/UX | docs/ui-reference/v03-inicio-dashboard/entrada/referencia.png | 8491BFF44A7CABDCDC2E99F4204C170118D9572296A98BEE12B5C64361749102 |
| N | Referencia UI/UX | docs/ui-reference/v03-inicio-dashboard/entrada/spec.md | FF5A6F771156EA52B41B93D5A8EC400E94DF7E494AA76B1091547722831C3A37 |
| N | Referencia UI/UX | docs/ui-reference/v03-inicio-dashboard/entrega-frontend/resumen.md | F5968C941D50C57A151EE61A257939C22A113D9CB469EDF0766E2048C725639B |
| N | Referencia UI/UX | docs/ui-reference/v04-productos-reglas/entrada/referencia.html | 44841B68E1D1F1B309E9EF54B7211C4731315B63A2373AF79B429E7AB6D42B22 |
| N | Referencia UI/UX | docs/ui-reference/v04-productos-reglas/entrada/referencia.png | 418EDC2B7268CCC89D2967ABA96BD9CEE61BAC54A28DC836541782E05718459A |
| N | Referencia UI/UX | docs/ui-reference/v04-productos-reglas/entrada/spec.md | 4F8DFA49EA4E4729F8F056D657405CFB118BECB9B11D7472883190615356B49C |
| N | Referencia UI/UX | docs/ui-reference/v04-productos-reglas/entrega-frontend/resumen.md | C131EA472978DEBEFF07B6047848CAED6C5D0F41DA7D08BFDF27894B84367205 |
| N | Referencia UI/UX | docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.html | 5B4ED372E77519E7D148A932314E0DC732054AAAEB399C30062C2F7B80A266E4 |
| N | Referencia UI/UX | docs/ui-reference/v05-laboratorio-simulacion/entrada/referencia.png | F01DB294D0D1FA596B7A02A81C0A0B41D3E429FFBD390BB4D57B1DFB08F94796 |
| N | Referencia UI/UX | docs/ui-reference/v05-laboratorio-simulacion/entrada/spec.md | 9A93B350C0F318251D306A9FCC9E43BAFCF74352B8D151E7C8E30A5FE8675119 |
| N | Referencia UI/UX | docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/resumen.md | 324299C630D8E6F09CEF70E0244F46D75263B8D5BF416C24409A73D8BC042E0E |
| Base | Configuración y herramientas | eslint.config.mjs | 6BE22288B1AE4702302D18449FDEBA22E45267580BF20D0904AA47DBB7BD293F |
| M | Docker | infrastructure/docker/compose.simulator.yaml | 3E539D64CF22615D5F6823EFA80163722BE998CCB1CA35A05708F19FA6F6D3E2 |
| Base | Docker | infrastructure/docker/compose.testing.yaml | E8820E0442F8A7ACE1F8D52FFE5F3CDD0924639C6A987045CAA5F385F10CF8FF |
| Base | Docker | infrastructure/docker/Dockerfile | 784C9C1FE5359D41E06F54E42338B5D0D0599992961BADB7CE76299BB38246E8 |
| Base | Docker | infrastructure/docker/init.sql | 3902E0C19B6BEBBBA828F0D027BCA62B4EE28B2DBFD747720C695B31C0BECEEA |
| Base | Docker | infrastructure/docker/localhost.mjs | 6F3E94C45E09562EF3A68A0F23CDB56EA49B82B1136496D25BCBCF079BD91AAD |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/bruno.json | 0162EDF757A46AD0A53BFA9B3D4C4DA722F0B3E3F571C2087E89D0FEE0F6E26C |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/environments/Local.bru | D0943495E734D76EEF5589DBBBED49989FEDBBA98815D3C913989F602552B1B3 |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/Estado.bru | 4F4A54D8D4F4798337786A41BD0297CC28FC818B7508288A0DF777BB9444036E |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/Historial.bru | B58E511D1E2DED0BA8F978B254508CBA91B469C45AB8206A65E1AF5CCD3CDDC3 |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/Permiso.bru | C7458797EB99D082DDF221A6D03235E9F04585F7DF548EF7CA1224CD947FB5C5 |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/Solicitudes.bru | 6C9FFA232943D1AF910E965341149F23A21741F617EE73A394F7FA863144B062 |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/bruno/Venta.bru | 9F9BB969DE70B99AFB1D37DCCC0CD32F285BCFAE6F1007231393F855B91103A2 |
| M | Simulación WireMock | infrastructure/mock-mercadolibre/catalog.json | A30E10EBAC49D774B1CC9A22D8C7F4695991780EB7BE72865F690EABCE6D9039 |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-1-v1.png | 150A3EDFD2432A06655DF01026C1FCF40664A73D5859B0F9D788D85240B4968C |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-2-v1.png | CBDE0D4053175C6DAEFA62156666A6A21A4E51957010BE34D13C590E53E04624 |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-3-v1.png | 2D6F7A0486DF5D2A5F95F7A5857E921191F6E7E77E3BA675E6600A39DF6AD53B |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-5-v1.png | 61700AF856BA7FF81FCBBE41A201FB447841E7A659076105D30324D2F4DFC2D2 |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-7-v1.png | 57118BE15DFCBDC5A8668B58318593193DB9B5F4204421DC70B023A65E5F7924 |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/guides/sim-listing-8-v1.png | CC40A8D83B07D7A09AEB3120262E93E212D1F17A859A0DC76C4C119393F6D367 |
| M | Simulación WireMock | infrastructure/mock-mercadolibre/lab.mjs | DC3AA6CCCAADE7D1753F901817869A360AB2B06E9E3DE300B73054D131966380 |
| N | Simulación WireMock | infrastructure/mock-mercadolibre/listing-guides.json | 3203C0C9528858605A5D6EAB484606D4FF8E7FC26DE7C76ACD027712E7CC96DB |
| Base | Simulación WireMock | infrastructure/mock-mercadolibre/mappings/info.json | 1BE5555378C6B88702278413714D3AF28DDD7F1454C79DFA612FCE3EB35C3DAE |
| M | Simulación WireMock | infrastructure/mock-mercadolibre/products.json | B79E0991BBF48CBCB1F87B1ED538E4C98CF6A13DA80152CEFE6B611A50F8B325 |
| Base | Configuración y herramientas | package.json | D5E93E93B086C4D0B79A7C7A54E70793ECE1210BBD09926C0E46B2C07B88B3D7 |
| Base | Configuración y herramientas | packages/config/package.json | E39A2E370D93643B65A60095727216947AFC3D5E951DA4FE07EE0546A842F9BE |
| Base | Contratos y paquetes | packages/config/src/index.ts | C4832A98D0440EB129E5FC7CC5661F35A005B25DFD6D5C5E4E0B6B7C499D7B82 |
| Base | Configuración y herramientas | packages/config/tsconfig.json | 10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002 |
| Base | Configuración y herramientas | packages/contracts/package.json | C32A6F9409B06F12E7B8E7F3B153C674BB7E12B7B83A03396A140A4D00F324C9 |
| N | Contratos y paquetes | packages/contracts/src/contracts.ts | D1B90ECDFFABBE767EE4BDF3E28840EF75A49B76E85721862286A2E620D57CD1 |
| N | Contratos y paquetes | packages/contracts/src/demo-data.ts | 72C8B40D233230ECA2037D9D0722E862FA8B0E37D8A5DA68D9C218AAC3DDCC4E |
| M | Contratos y paquetes | packages/contracts/src/index.ts | 9ED8397F301C856967D76DF5E4D03B4F3A2731B7B255877F49E6A246A1464410 |
| Base | Configuración y herramientas | packages/contracts/tsconfig.json | 10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002 |
| Base | Configuración y herramientas | packages/database/package.json | 9DED0491445D49F4B2856D7BCFF51B6490A16EB77900BC6F16BA52D8DC7EE577 |
| Base | Configuración y herramientas | packages/database/prisma.config.ts | B039038B3F8F9E3ABDAFB6C2EF34E23DE3B97EEC8DC934E49D7CBFE262B26D45 |
| Base | Migraciones | packages/database/prisma/migrations/202611280001_foundation/migration.sql | BADD8C8C3E518F0534F13D4552EFDF3D0E81039A062740E74278301428BFD0B6 |
| N | Migraciones | packages/database/prisma/migrations/202611280002_lab_order/migration.sql | 4CC5E89EFC973EF93107A005028771BEA1AC398ABE0329876D8B72F42D43A682 |
| N | Migraciones | packages/database/prisma/migrations/202611280003_lab_order_access/migration.sql | 5DFDE9F57E619FFF868EF3A67EDEC9594D2B8587A39CF203218F2085A8CCC61F |
| N | Migraciones | packages/database/prisma/migrations/202611290001_lab_contact/migration.sql | 09D632DEF9BEC5160E89770175BC6A3D7228D502039F81C47F937BEE1E6D25F0 |
| N | Migraciones | packages/database/prisma/migrations/202611290002_lab_rule_creation/migration.sql | 46E96EA999357095C7FE07224BE45E9E69934E3DEE6EF2FC710DFC9D690B3CBD |
| Base | Migraciones | packages/database/prisma/migrations/migration_lock.toml | E0F301404B533BEA819CAFBC56CA2A9D9BCC2CF97D6350473E3A008F0637CC12 |
| M | Contratos y paquetes | packages/database/prisma/schema.prisma | 3D9DD58A48DD60ECF7A20B2B71CD97A11E344EFA96E76C02E4503209970D3206 |
| Base | Contratos y paquetes | packages/database/src/index.ts | E771CEF0F98F52A4CED38348334140076006557F4E68AD948DDE787C6473075E |
| Base | Contratos y paquetes | packages/database/src/seed.ts | 8F931E1FEC454FBDC05626E3C5148EA7EC90C011A3D21EAD0CBAA5812AC41BEB |
| Base | Pruebas automatizadas | packages/database/test/foundation.test.ts | 1AB4FF79A5B9ACCD556883A7E8D83C258A5EFE1B18906F979E3801AF21B9F4E9 |
| Base | Configuración y herramientas | packages/database/tsconfig.json | 10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002 |
| N | Contratos y paquetes | packages/integrations/mercadolibre/automation.mjs | 9FB977AC14DFA4A8EFB357F29CFB58CE69B9982CF3F7F5B19E00C9B993BBF78D |
| M | Contratos y paquetes | packages/integrations/mercadolibre/simulated.mts | 199D11499494D2396F55B90D96996D498B3FE088C78988FB901A5A8CA5FDAA7C |
| Base | Configuración y herramientas | packages/shared/package.json | 3D58E0B524B7A8740243C23017383418595E6D80372C0D49A728100540D6CABC |
| Base | Contratos y paquetes | packages/shared/src/index.ts | D339BEAE141ED6D7A022802EB79A2BA2337C47327DE17AE8B32E47FFC2048AB7 |
| Base | Configuración y herramientas | packages/shared/tsconfig.json | 10FC464B6407F3EBD9E56DED4CFB81AFABFEFA97638F7F85B9E25636DFC5A002 |
| M | Configuración y herramientas | pnpm-lock.yaml | 6CC4994E39BE8C1B41F84E1BA68D3FCF8717104D2D1F1C4989CF03E633A732DC |
| Base | Configuración y herramientas | pnpm-workspace.yaml | AC546766AC216B6D55049710E32FFA3592E89FD8CD14CC1FD58138B131FE85B8 |
| Base | Documentación técnica | README.md | 4410BCA135B2752B7014B31725A4EBADCB89A1BD9D17D87A8C49774030880A11 |
| N | Pruebas automatizadas | scripts/f02-cycles.mjs | 6786C37DC262C726A1D4021B52FE3E64F32B3E7B277BD502D2E51F0BA61848DD |
| Base | Configuración y herramientas | scripts/fingerprint.sql | 8DD49863BB6EC90426C0480991608011C823FD744EDD2957E2295BA21C1B1B76 |
| Base | Configuración y herramientas | scripts/manage.ps1 | 7D008ACF8FE8DA4E72E63394678BD7887264F3F7770408262020B9B813362AD7 |
| Base | Configuración y herramientas | scripts/simulator.mjs | CCD4E4F3ECDC4440A73B12E792A7E3E7BEEDE0FBE1282E0DA4F7E6AEA4CF851A |
| Base | Configuración y herramientas | scripts/verify-restore.ps1 | 4573D0C1B07DA37A854EB0207BA21D5A7C375290C3E7AA6734ABF9BE327F9FEE |
| Base | Pruebas automatizadas | tests/integration/diagnostics.test.ts | 64E23A1FF5C1198C52D32A55EB3D07CCB4B8B742948218C1E008C33149482875 |
| Base | Configuración y herramientas | tsconfig.base.json | 4F8D1EDD683EB7191CF455A49F01A46152980FFC534777466A71793896BA7EF0 |
| N | Documentación F02.1 | docs/auditoria/f02-1-consolidacion/archivos-a-excluir.md | Entrega actual |
| N | Documentación F02.1 | docs/auditoria/f02-1-consolidacion/archivos-a-versionar.md | Entrega actual |
| N | Documentación F02.1 | docs/auditoria/f02-1-consolidacion/plan-checkpoint.md | Entrega actual |
| N | Documentación F02.1 | docs/auditoria/f02-1-consolidacion/resumen.md | Entrega actual |
| N | Documentación F02.1 | docs/auditoria/f02-1-consolidacion/revision-seguridad.md | Entrega actual |
