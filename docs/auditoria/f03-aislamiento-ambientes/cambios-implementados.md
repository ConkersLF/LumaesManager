# Cambios implementados

Se revisaron los hallazgos F01, los resultados y limitaciones de F02 y F02.2, la hoja de ruta, el estado local, el contrato del laboratorio, los servicios y sus pruebas. Se mantuvo el monorepositorio y la política de integración real apagada.

| Componente | Intervención |
|---|---|
| packages/config | capabilities, localResources, requireOperation, labEnabled, checkJob, requireTesting, readConfig y databaseUrl. Separación de capacidades, modo, destinos y recursos |
| packages/contracts | LabJob incorpora scope obligatorio. Se preserva el contrato de respuesta de diagnósticos |
| API y worker | Prefijo común de BullMQ, sello de trabajos, validación previa de registro de rutas, comprobación del trabajador y de operaciones sensibles |
| Next y BFF | Se reutilizan las guardas existentes mediante lab-client. Origen exacto, sin redirecciones, sin concesión implícita por APP_ENV. No se cambiaron páginas, componentes visuales ni CSS |
| PostgreSQL | init.sql usa el nombre asignado por Compose. Seed y migración mediante el paquete validan destino y rol antes de ejecutar. Sin cambios de esquema ni de migraciones |
| Simulación | Se pasa de /adapter a /workspace/packages/integrations/mercadolibre para resolver la política compilada común. Actualizados consumidor, CLI y montajes de solo lectura. Se conserva /lab |
| Dependencias | Web y database declaran el paquete interno config. El lockfile añade enlaces de workspace, sin paquetes externos funcionales nuevos |
| Lanzadores | Validación de variables, rechazo de sustituciones y pruebas limitadas a testing. Proyecto de pruebas independiente del anterior |
| Pruebas | Nuevas pruebas de política, guardas BFF y exclusión Docker. Los casos de web existentes reciben el perfil completo y comprueban el rechazo de un ambiente incompleto. Se exige testing antes de escribir en integración |

## Inventario exacto del parche

24 rutas existentes y tres nuevas. Las siete evidencias documentales y el ZIP se generan después del ensayo y se excluyen de este recuento. La siguiente columna identifica los bytes locales validados mediante SHA-256.

~~~text
9C62A9FEA9E45DA8D38FE2A256B83EB6C5FA7DD500F1CD4F0DC7057FC6AEEC11  .dockerignore
8B7C39B961CDBCEFDDA0B7A82021092C60F48A6C74D02EFA619526B0137FBFB5  apps/api/src/lab.ts
A50240403F2F6E66A03DFDF86E77A87F21AEDE63EE5DE91CD5AB6B24176ECC3A  apps/api/src/main.ts
BDBB6B3DB0D49A6CE33D491AF004C7B84060D36A5F793D4FA67FD0ED45D30E87  apps/api/test/read-job.test.ts
5BB4AF50AA34113D566B3718BED6A3D2AFFC93B23C474BAB4CC15AACAF48C8B6  apps/web/lib/demo-data.test.ts
D8FB25FE8B586F17CDF2ADAF0FD43252328760FE8680956CF502DE66C9BBA06C  apps/web/lib/isolation.test.ts
AD69A475F5BA6FE958DFF1689440917E0063CAF12526C07210A96FB11845E03F  apps/web/lib/lab-client.test.ts
FA0E7252C77475AC45F86E5622B418E9D6968A7A3343A5D006352E36C17061DD  apps/web/lib/lab-client.ts
41A8B901C13A028BAF04726F64EE0E8B2B2C14D305B408FF81FBAE084EDEDBA3  apps/web/package.json
11F134D524783CD562AD38AE2845E3B68810E83E5E9452418423DA1A440A07BD  apps/worker/src/main.ts
BA5484AE6F0985045B2AEAE1F331891DF805DE855E350C12578DB3A7D5F7BFA1  compose.yaml
4F45D642CC5A07D29108B7BC3EEE47882A154996425FC59FFA36DFCF3AD94739  infrastructure/docker/compose.simulator.yaml
8DFA8FBEAE24F3532F3C42AC6C54ECB42A25EA70CBB2ADF072F78C933B5C6989  infrastructure/docker/compose.testing.yaml
BD29A4C38B1EC4D0C270801DF2A5D1215F7A8F372A2CB62CAF1191FD33D73D0C  infrastructure/docker/init.sql
F4244A9852564D7EADF8C4893FF5AF169A7B03E45E3ED6FB046273810F68EAF9  infrastructure/mock-mercadolibre/lab.mjs
0457C0946585B0DB5415000BBA4328CC58E052D81C2745F49E83169CE8D1BAD9  packages/config/src/index.ts
6F1F01FBEEC92CBF98BFBA0A3D091FA16E87A18B3D7ECABD93BB0BA4D2B89D13  packages/config/test/policy.test.ts
4A0937398FB75EB791870075E98F343927152D0F19D3F0D14141FE0A67C77842  packages/contracts/src/index.ts
1AF525FA08EC589FEA5C05280DFE343E916A67605307C5F4B2129E19066D7B62  packages/database/package.json
D33624F10577131CD0D48681A47C904839818A17B4DCB188E904EB9635AF0841  packages/database/src/seed.ts
43AAA36E965106EA75C9CF5F4E9D364FA2184D41AD61E4A50833B61B8E8EAA75  packages/database/test/foundation.test.ts
2F7A700442E9AF4D4CAEF339F3DECDA028F83476967C642F215CF5731960093C  packages/integrations/mercadolibre/simulated.mts
49FD1DB7D12B31E57C6875B552410BBC87FE5D0B292D382FDE6C735F46754F17  pnpm-lock.yaml
6C4C2757443027DFEC38486C9D49FB415A33029E951000A80D1EB3BD76ED5C5F  scripts/check-dockerignore.mjs
41C860539DF545FBF7E31F2223B20ADC64E7C19C42F1324E4EA015C65F7A777A  scripts/manage.ps1
1B15C616AD04CD19DFD363CB4D99BBC40A30A926168A6006FE64CF4183D8FA78  scripts/simulator.mjs
0F55AB4E3D7C287604849C4404451A4EA9B4480AF49845EF89803798EDD486EE  tests/integration/diagnostics.test.ts
~~~
