# F10.2B.3B.3A · Imagen y revisión

- Nueva imagen local lumaescommercial:f10-2b-3b-3a con ID sha256:c02c93f4c889e42429c32d4f26e7817666626759623e212ed7c17356ef8c53b5.
- Anterior conservada lumaescommercial:f10-2b-3b-2a con ID sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4.
- HEAD d663dafeca42dd5b4b6214a7779bf5c6a30de5d3 más cambios posteriores sin commit. La etiqueta Git no reproduce por sí sola el árbol.
- Node v24.22.3, pnpm 10.34.9, @prisma/adapter-pg 7.10.1 e ioredis 5.11.1. Base por digest y lockfile congelado. Cachés y paquetes de sistema pueden cambiar la imagen.

~~~powershell
Set-Location D:\Desarrollo\LumaesManager
docker build -f infrastructure/commercial/Dockerfile -t lumaescommercial:f10-2b-3b-3a-rebuild .
docker image inspect lumaescommercial:f10-2b-3b-3a --format '{{.Id}}'
~~~

Verificar el artefacto efectivo y volver a probar si cambia. La superposición infrastructure/docker/compose.commercial.3b3a.yaml fija la etiqueta de API, web y egreso con pull_policy never. Se comprobó Compose config y se verificaron las transiciones en el laboratorio con su configuración aislada equivalente. No usar la etiqueta como sustituto del SHA. El archivo no se aplica de forma automática.

37 huellas locales, incluidos 19 archivos comerciales cotejados dentro de la imagen.

|Ruta|SHA-256|
|---|---|
| infrastructure/commercial/admin.cjs | 7EF317A64BDC8717F93EFC792A36EFC68CA3F2CE5BA59723A9C7CF3DED6E87F8 |
| infrastructure/commercial/egress.cjs | A18D520E18574431112733383D8C16BAB209F0305B07CFF61448C4BF1CFFC90F |
| infrastructure/commercial/oauth.cjs | 1D39AF4108A841AE5A732CCA1876E26358E9B55B20546C36FB129A7875CA602A |
| infrastructure/commercial/server.cjs | 1E8D598F83FEDB94A4C455D0E5C8FFAA4A8616464CD9CD9B163E4B8E9C3FD1FC |
| scripts/commercial-backup-wizard.ps1 | 8755CC52965E933C6D9B7FDDEBBCD88FFBB56F40C4B675898636D81EAEC29678 |
| apps/api/test/commercial-environment.test.ts | 557EE9F282587181C59989F6AE9722EB99CF4C4854ED1BF245758E7BE4517389 |
| infrastructure/commercial/common.cjs | 6A03680931CBDAA76B85EEF3708B2B720CAAA370B6590975C21C920C1135A1EA |
| infrastructure/commercial/Dockerfile | 0B88E8278B9D0ABE595D27B700F6C748275ED2A447F47B017A4FEA227045C23F |
| infrastructure/commercial/guard.sql | 725A5CFB5AF9C3A7A59140CB81CB5DB3AD03E49812ACE66549FC3CCAAA162606 |
| infrastructure/commercial/guard_v2.sql | 46EA44CCA0ABDFCE35E5D670FDAD354BAE977F58078CD78C5AC1EDDCBCAE6FE1 |
| infrastructure/commercial/guard_v3.sql | 1B6CDB44B285B707A4A1965D9B7F77FB181FB7055B0E2DA92A585F4A4D37B5F5 |
| infrastructure/commercial/healthcheck.cjs | 1D2AE947144BAAC2E516CCED0B36367D5DCFE9775AFE0F507E602E329CB4DA8A |
| infrastructure/commercial/private.yaml | 0A67349C9532AB7F8C8B1C0631C5D799B3D9424908235D019C1ABEDEF935F361 |
| infrastructure/commercial/provision.cjs | A29741A6651B57D4303035F7660A98BFB11E40CCA5E319DF494F17B40BD7D230 |
| infrastructure/commercial/receiver.cjs | 73D9B2218F4189BF195BB645724953EF867D9DF02BD86473661CE73C58016B0F |
| infrastructure/commercial/schema.sql | 2C9696FF782818175C4D210FE877551EC9F58CD6E097FE3EDF768D89E04D3DD1 |
| infrastructure/commercial/tunnel.yml | E4EAA9D002A44E48BDD87A8465DC0451E931A95050D347874A8B87FC7DD9DDBB |
| infrastructure/commercial/verify-provision.cjs | A63547BB04D963D6178EE97AD7D07F39F26462D26925682FF3F1356E1A6FBD54 |
| infrastructure/commercial/verify-provision.test.cjs | 44A314C6EB60D5091D70F1F026F75EC2E3532B71398E4398D1A26AB7472E5AFD |
| infrastructure/docker/compose.commercial.yaml | 348E8228132F1D3E5D202BCDCE3E45ACFBF1C2A2CA1310F6B04D5593711C42F0 |
| infrastructure/docker/compose.commercial.windows.yaml | 49E5142286E33A2BE66C767CE55DCAB882419FC69415DEF4B166E69B0A98B8D6 |
| infrastructure/docker/compose.commercial.tunnel.yaml | 53D47F6BF12BD99D69F39F79FC310A56359B64D4E58E32AA8CB402B5ED776C35 |
| infrastructure/docker/compose.commercial.egress.yaml | 58B8DB82BB7721F6AC461FA49748A17DE8C3752818563F27880DFAAE41C49C14 |
| infrastructure/docker/compose.commercial.egress.windows.yaml | 6A95662F996EC5A35409282A84D0ED6D564719B75D547B0DAF2BEBCDF8D4FCAF |
| scripts/commercial-backup.ps1 | 6D75B7493D45C9FA31C84B62047E8EBFF7CF5D35843DB5A0F4650212EC2449A0 |
| scripts/commercial-control.ps1 | 0D32DD630C480D718CC959AE2A42F30CA9E9E5FA99ACF9902912B035C533FDBA |
| scripts/commercial-host-inventory.ps1 | A3A08F247EC7483F057626CDF9F5E6B85214D765C6B549311B970379C782D328 |
| scripts/commercial-provision.ps1 | B4E9E594CFB01F695ED7C1B7D1A25036B49C08E03EC3E4EAEDE5B6ECF2108E84 |
| scripts/commercial-quota-test.ps1 | 0E35A5ECBE18C1D442905D4D4E37B83B3D1EC7989CE0BA847E590F782DFF33E5 |
| scripts/commercial-quota-test.sql | B699BF9D50A6A828CF982D4057540BDB22E16924BE7571350BCB86D460878E69 |
| scripts/commercial-trial.cjs | C87D6E05B62CB3219165181B4E484D1B0B07517D5AAD090688BCAE2874E1A509 |
| infrastructure/commercial/scope-policy.cjs | 3FC53084EEFC8810F7DF0D734DC7808CBE377708BAFC31F8D5CE6F699655D639 |
| infrastructure/commercial/scope-review.cjs | 272B7ACC1F9BF38C535BCD51D09642EFB3411AC26AD2312B203A2AEB380D5772 |
| infrastructure/docker/compose.commercial.3b3a.yaml | F1D2FDC703B5D804C24E28DD721CE7FBDCEFC3B5ED8711A34C0265FB965F54C4 |
| pnpm-lock.yaml | 51CF0CD1749B9E3EA60BF011962304F973461431CCABE04CD705D3E7B3810A77 |
| package.json | E9297A66B342985B61D067C9C34CAAD520CEFB7BEFD41E6B585F4D7D1AAB01EB |
| pnpm-workspace.yaml | AC546766AC216B6D55049710E32FFA3592E89FD8CD14CC1FD58138B131FE85B8 |
