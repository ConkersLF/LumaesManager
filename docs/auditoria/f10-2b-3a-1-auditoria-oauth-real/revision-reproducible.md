# Revisión reproducible y despliegue selectivo comercial · F10.2B.3A.1

---

## 1. Estado de Git y checkpoint conservado

- **HEAD actual:** `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`
- **Árbol de HEAD:** `63a0f9552b0d13a8f459d89bc6a62f5c1dae65dd`
- **Tag conservado intacto:** `checkpoint-f10-2b-prepublicacion-comercial` -> commit `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3`
- **Working tree:** Conserva íntegramente los avances no confirmados de `F10.2B.2B`, `F10.2B.2B.1`, `F10.2B.2B.2`, `F10.2B.3A` y las correcciones de `F10.2B.3A.1`. No se crearon commits, tags ni `git push`.

---

## 2. Hashes SHA-256 verificados de archivos críticos vigentes

### Modificados o ampliados en `F10.2B.3A.1`
|Archivo|SHA-256|
|---|---|
|`infrastructure/commercial/admin.cjs`|`7EF317A64BDC8717F93EFC792A36EFC68CA3F2CE5BA59723A9C7CF3DED6E87F8`|
|`infrastructure/commercial/egress.cjs`|`16073367CC97BB04B5CE36192267B9905C6B26D20B6E351B80B464A87A460994`|
|`infrastructure/commercial/oauth.cjs`|`A64D07357C5EB2154BBBA0112DB981B44A1B6D68680F88446F897F65BE814DB5`|
|`infrastructure/commercial/server.cjs`|`0B1EF63140E3A16F8833D4A3384838C58FBA47BD1317A4C762369D03E6DD1D48`|
|`scripts/commercial-backup-wizard.ps1`|`8755CC52965E933C6D9B7FDDEBBCD88FFBB56F40C4B675898636D81EAEC29678`|
|`apps/api/test/commercial-environment.test.ts`|`9754FFD5AD1347409DDD1C3B14B4CA81E78B4FB1CBD71266D01836C2BC9C52E3`|

### Resto de archivos críticos verificados intactos
|Archivo|SHA-256|
|---|---|
|`infrastructure/commercial/common.cjs`|`6A03680931CBDAA76B85EEF3708B2B720CAAA370B6590975C21C920C1135A1EA`|
|`infrastructure/commercial/Dockerfile`|`0B88E8278B9D0ABE595D27B700F6C748275ED2A447F47B017A4FEA227045C23F`|
|`infrastructure/commercial/guard.sql`|`725A5CFB5AF9C3A7A59140CB81CB5DB3AD03E49812ACE66549FC3CCAAA162606`|
|`infrastructure/commercial/guard_v2.sql`|`46EA44CCA0ABDFCE35E5D670FDAD354BAE977F58078CD78C5AC1EDDCBCAE6FE1`|
|`infrastructure/commercial/guard_v3.sql`|`1B6CDB44B285B707A4A1965D9B7F77FB181FB7055B0E2DA92A585F4A4D37B5F5`|
|`infrastructure/commercial/healthcheck.cjs`|`1D2AE947144BAAC2E516CCED0B36367D5DCFE9775AFE0F507E602E329CB4DA8A`|
|`infrastructure/commercial/operator.py`|`F81CB3CBED8DA4C7B9392A336DBDC56FFB57FA24C6ABAE9144BD1B928E9BC70`|
|`infrastructure/commercial/private.yaml`|`0A67349C9532AB7F8C8B1C0631C5D799B3D9424908235D019C1ABEDEF935F361`|
|`infrastructure/commercial/provision.cjs`|`A29741A6651B57D4303035F7660A98BFB11E40CCA5E319DF494F17B40BD7D230`|
|`infrastructure/commercial/receiver.cjs`|`73D9B2218F4189BF195BB645724953EF867D9DF02BD86473661CE73C58016B0F`|
|`infrastructure/commercial/schema.sql`|`2C9696FF782818175C4D210FE877551EC9F58CD6E097FE3EDF768D89E04D3DD1`|
|`infrastructure/commercial/tunnel.yml`|`E4EAA9D002A44E48BDD87A8465DC0451E931A95050D347874A8B87FC7DD9DDBB`|
|`infrastructure/commercial/verify-provision.cjs`|`A63547BB04D963D6178EE97AD7D07F39F26462D26925682FF3F1356E1A6FBD54`|
|`infrastructure/commercial/verify-provision.test.cjs`|`44A314C6EB60D5091D70F1F026F75EC2E3532B71398E4398D1A26AB7472E5AFD`|
|`infrastructure/docker/compose.commercial.yaml`|`348E8228132F1D3E5D202BCDCE3E45ACFBF1C2A2CA1310F6B04D5593711C42F0`|
|`infrastructure/docker/compose.commercial.windows.yaml`|`49E5142286E33A2BE66C767CE55DCAB882419FC69415DEF4B166E69B0A98B8D6`|
|`infrastructure/docker/compose.commercial.tunnel.yaml`|`53D47F6BF12BD99D69F39F79FC310A56359B64D4E58E32AA8CB402B5ED776C35`|
|`infrastructure/docker/compose.commercial.egress.yaml`|`58B8DB82BB7721F6AC461FA49748A17DE8C3752818563F27880DFAAE41C49C14`|
|`infrastructure/docker/compose.commercial.egress.windows.yaml`|`6A95662F996EC5A35409282A84D0ED6D564719B75D547B0DAF2BEBCDF8D4FCAF`|
|`scripts/commercial-backup.ps1`|`6D75B7493D45C9FA31C84B62047E8EBFF7CF5D35843DB5A0F4650212EC2449A0`|
|`scripts/commercial-control.ps1`|`0D32DD630C480D718CC959AE2A42F30CA9E9E5FA99ACF9902912B035C533FDBA`|
|`scripts/commercial-host-inventory.ps1`|`A3A08F247EC7483F057626CDF9F5E6B85214D765C6B549311B970379C782D328`|
|`scripts/commercial-provision.ps1`|`B4E9E594CFB01F695ED7C1B7D1A25036B49C08E03EC3E4EAEDE5B6ECF2108E84`|
|`scripts/commercial-quota-test.ps1`|`0E35A5ECBE18C1D442905D4D4E37B83B3D1EC7989CE0BA847E590F782DFF33E5`|
|`scripts/commercial-quota-test.sql`|`B699BF9D50A6A828CF982D4057540BDB22E16924BE7571350BCB86D460878E69`|
|`scripts/commercial-trial.cjs`|`C87D6E05B62CB3219165181B4E484D1B0B07517D5AAD090688BCAE2874E1A509`|

---

## 3. Distinción estricta de imágenes Docker (mutable tag vs digest inmutable)

El tag `lumaescommercial:2a` es **mutable** y ha apuntado a tres revisiones distintas:

1. **Imagen actualmente en ejecución en `lumaescommercial` (`api`, `web`, `receiver`, `proxy`) — pre-3A:**
   - Config ID / digest: `sha256:dce3dbb915913fcc14fe0a515b22c9aa537150a5792cf499a328691de214b978` (iniciada `2026-12-17T22:38Z`).
   - Otros contenedores en ejecución intactos: `connector` (`4955524aeaa3` / `cloudflare/cloudflared@sha256:4955524aeaa379e154023d5a027c250f7b35041a2e7e950cf13f144bc9b9c5ba`), `postgres` (`postgres:18-bookworm@sha256:e742a26...`), `redis` (`redis:7.4-alpine@sha256:7f7d30b...`).
2. **Imagen reconstruida en `F10.2B.3A` (no desplegada):**
   - `sha256:1e493daf9dea73a7410445100eda32fe3c36b4f9c33e6822dcf0ab2ae2bacb05` (creada `2026-12-17T23:33:51Z`).
3. **Imagen resultante de esta auditoría `F10.2B.3A.1` (construida y probada):**
   - **`lumaescommercial:2a`:** `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871` (creada `2026-12-18T00:58:52.19404729Z`, manifest `sha256:ddd2cd678b570e04b6621fd61600f7ea0967539cb4dd09a713e382305bfe75bd`, config `sha256:32665389ab12052f4ecc154b95ac735206dcd55bd4c0ff695ef2594b4e3cdfc3`).
   - Imágenes auxiliares de regresión final:
     - `lumaaudit141:test`: `sha256:104a21338a8c75e18b162a08282db4385b7c983ed6135ca8d028c0e77ee39fd0` (creada `2026-12-18T01:24:01Z`)
     - `lumaaudit141-browser:test`: `sha256:8c03da9d62c54c7f8db23d067ea41e5fa196d3c69b2a8fa3488a5ceffa` (creada `2026-12-18T01:24:54Z`)
4. **Imagen a usar durante `F10.2B.3B` (primera autorización real):**
   - La revisión **`sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`** (o una reconstrucción idéntica verificada con `docker inspect lumaescommercial:2a --format "{{.Id}}"` tras confirmar los SHA-256 de archivos arriba listados).

---

## 4. Procedimiento de despliegue selectivo sin interrupciones innecesarias (No ejecutado en producción)

Para actualizar `api`, `web` y desplegar `egress` con la imagen auditada sin reiniciar **`receiver`**, **`postgres`**, **`redis`**, **`proxy`** ni **`connector`**:

1. Verificar imagen local `lumaescommercial:2a`:
   ```powershell
   docker inspect lumaescommercial:2a --format "{{.Id}}"
   ```
   (Si difiere de `sha256:e703a7966c10d1726bb23140c13e1f7e1fb391ae58b853e381d67ca6f3181871`, reconstruir con `docker build -f infrastructure/commercial/Dockerfile -t lumaescommercial:2a .`).
2. Instalar Client Secret (`InstallClientSecret`) y ejecutar `AddEgress` + `EgressUp` (los contenedores `migrate`/`provision` one-shot y el nuevo `egress` arrancan directamente sobre `lumaescommercial:2a`, y `EgressUp` recrea `api` sobre `lumaescommercial:2a`).
3. Recrear selectivamente **`web`** (y **`api`** si `InstallClientSecret` corrió después de `EgressUp`) con `--no-deps --force-recreate`:
   ```powershell
   docker compose -p lumaescommercial -f infrastructure/docker/compose.commercial.yaml -f infrastructure/docker/compose.commercial.windows.yaml -f infrastructure/docker/compose.commercial.egress.yaml -f infrastructure/docker/compose.commercial.egress.windows.yaml --profile prepare --profile egress up -d --no-deps --force-recreate --wait api web
   ```
4. Verificar que `api`, `web` y `egress` corren la nueva revisión (`e703a796...` o config `32665389...`) mientras `receiver`, `postgres`, `redis`, `proxy` y `connector` conservaron su `StartedAt` original sin cortes de webhook ni túnel.
