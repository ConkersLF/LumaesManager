# F10.2B.2B · Revisión reproducible, hashes SHA-256 y propuesta de checkpoint

Inventario exacto tomado **después del último cambio funcional** y tras aprobar la regresión completa en `lumaaudit141`. No se ejecutaron `git commit`, `git tag`, `git reset`, `git clean` ni `git push`.

## 1. Estado de Git y dependencias base

- **`HEAD` efectivo:** `69273a0f678f515f7ef70806403a71b573ce8b02` (`checkpoint-f12-frontend-personalizaciones-1-g69273a0`).
- **Archivos rastreados modificados:** `CHANGELOG.md`, `apps/web/lib/ml-integration.ts`, `apps/web/lib/ml-integration.test.ts`, `docs/HANDOFF.md`, `docs/PROJECT_STATUS.md`.
- **Migraciones Prisma:** **`18`** carpetas sin modificar (de `202611280001_foundation` a `202612140005_work_events`); [schema.prisma](file:///D:/Desarrollo/LumaesManager/packages/database/prisma/schema.prisma) SHA-256 `0fd79a83e32eae8ea8b5562a1e8399366862efaba04d643d8037088c48f4c044`.
- **Extensiones SQL versionadas intactas:**
  - `packages/database/extensions/f131.sql`: raw `d663127376ed48837cc90c42de5230fa4d1af1ed725b1bd8b321bc628d7d30b7`, LF normalizado `f52a11b0997408a1aa0444b8232bc04e187288440b678e29956e2e3849f199e8`.
  - `packages/database/extensions/f132.sql`: raw `357953e93c02f7e13a76b44788acf101b9587f07f392a836d4128adddfec1b0a`, LF normalizado `51d6e67b22bda9eb0f44e1fe3e11feb51bd6541158b7f8b78b8f0218bf84c7ed`.
- **Lockfile congelado:** `pnpm-lock.yaml` (`51cf0cd1749b9e3ea60bf011962304f973461431ccabe04cd705d3e7b3810a77`, `152,592` B) y `package.json` (`d5e93e93b086c4d0b79a7c7a54e70793ece1210bbd09926c0e46b2c07b88b3d7`).

## 2. Hashes SHA-256 verificados de artefactos comerciales y scripts

| Ruta relativa | Bytes | SHA-256 |
|---|---|---|
| `infrastructure/commercial/admin.cjs` | `9857` | `deb4f45454c4bec97378aa88f33ae9c508ddfb48a413cf8fa71b18c1b64d0041` |
| `infrastructure/commercial/common.cjs` | `9858` | `3474eeb588de974b59f9272c424dda05839037f3a0e83bc3aa9fb1d914bfdaa6` |
| `infrastructure/commercial/Dockerfile` | `978` | `0b88e8278b9d0abe595d27b700f6c748275ed2a447f47b017a4fea227045c23f` |
| `infrastructure/commercial/egress.cjs` | `13738` | `487df845760a15aebb390a6e90f28edd679d0a3c03cb7aa89600dcfe51d002ef` |
| `infrastructure/commercial/guard.sql` | `1150` | `725a5cfb5af9c3a7a59140cb81cb5db3ad03e49812ace66549fc3ccaaa162606` |
| `infrastructure/commercial/guard_v2.sql` | `5751` | `46ea44cca0abdfce35e5d670fdad354bae977f58078cd78c5ac1eddcbcae6fe1` |
| `infrastructure/commercial/healthcheck.cjs` | `682` | `5989943edbdd43062b6bcc96fea485908cb3ebf4617a0476d752cbec837aec59` |
| `infrastructure/commercial/oauth.cjs` | `13206` | `b36cd4af8152567bcdad1cd578e0b2fec5e36100ba4465e30d32c5fd2249f359` |
| `infrastructure/commercial/operator.py` | `4112` | `f81cb3cbed8da4c7b93922a336dbdc56ffb57fa24c6abae9144bd1b928e9bc70` |
| `infrastructure/commercial/private.yaml` | `910` | `0a67349c9532ab7f8c8b1c0631c5d799b3d9424908235d019c1abedef935f361` |
| `infrastructure/commercial/provision.cjs` | `8250` | `feeca1cfd7c98f36ca47c021e7edb34a72d6a33eb052bc3d866cbc86be575d87` |
| `infrastructure/commercial/receiver.cjs` | `4256` | `73d9b2218f4189bf195bb645724953ef867d9df02bd86473661ce73c58016b0f` |
| `infrastructure/commercial/schema.sql` | `6027` | `2c9696ff782818175c4d210fe877551ecf58cd6e097fe3edf768d89e04d3dd1` |
| `infrastructure/commercial/server.cjs` | `27052` | `118484b673b64dfa79dd1628f32a1f8b823d3201732d98853516b0ffec59cbc1` |
| `infrastructure/commercial/tunnel.yml` | `461` | `e4eaa9d002a44e48bdd87a8465dc0451e931a95050d347874a8b87fc7dd9ddbb` |
| `infrastructure/docker/compose.commercial.tunnel.yaml` | `991` | `aa8c74c81420d1aa4a970178780588799d417db652911aeee4374d49865e680e` |
| `infrastructure/docker/compose.commercial.windows.yaml` | `712` | `49e5142286e33a2be66c767ce55dcab882419fc69415def4b166e69b0a98b8d6` |
| `infrastructure/docker/compose.commercial.yaml` | `5351` | `348e8228132f1d3e5d202bcdce3e45acfbf1c2a2ca1310f6b04d5593711c42f0` |
| `scripts/commercial-backup.ps1` | `6954` | `159e4130a5505e3f196dbaf4adc62f05def13c719ed3667642a98d9478c625d7` |
| `scripts/commercial-control.ps1` | `4198` | `d0673ea0545215fa52cfa951e461bde14f69f5e5d86d308ca1b940428490b53f` |
| `scripts/commercial-host-inventory.ps1` | `6041` | `a3a08f247ec7483f057626cdf9f5e6b85214d765c6b549311b970379c782d328` |
| `scripts/commercial-provision.ps1` | `6836` | `0c0942af2cf174775d16b0665229e7ae12079c25c15fedc54dfd29f4068dd8c8` |
| `scripts/commercial-quota-test.ps1` | `1151` | `0e35a5ecbe18c1d442905d4d4e37b83b3d1ec7989ce0ba847e590f782dff33e5` |
| `scripts/commercial-quota-test.sql` | `6604` | `b699bf9d50a6a828cf982d4057540bdb22e16924be7571350bcb86d460878e69` |
| `scripts/commercial-trial.cjs` | `11827` | `c87d6e05b62cb3219165181b4e484d1b0b07517d5aad090688bcae2874e1a509` |

## 3. Imágenes Docker fijadas por digest / ID

- `lumaescommercial:2a` → ID `sha256:c7d8c48821d28dc45c7d25e90aea152fdd7c12750baa8697ddc73591e3ef1bc4` (`1.62 GB`)
- `postgres:18-bookworm` → digest `@sha256:e742a2668255221388004f3a42b6150a2103f5054ab3a4a93ae9e4f01e551c35`
- `redis:7.4-alpine` → digest `@sha256:7f7d30b7fdd09467bac58198a1f166dd69789d348d4fe859cccb20e0cf287fbe`
- `cloudflare/cloudflared` → digest `@sha256:4955524aeaa379e154023d5a027c250f7b35041a2e7e950cf13f144bc9b9c5ba`

## 4. Propuesta de checkpoint previo a publicación (para ejecutar únicamente por el propietario)

```powershell
# Verificar estado previo, crear commit reproducible y etiqueta local (NO ejecutado por el agente)
git status --short
git add -- infrastructure/commercial/ infrastructure/docker/compose.commercial*.yaml scripts/commercial-* scripts/b2-trial.cjs apps/api/test/commercial-environment.test.ts apps/web/lib/ml-integration.ts apps/web/lib/ml-integration.test.ts docs/auditoria/ CHANGELOG.md docs/HANDOFF.md docs/PROJECT_STATUS.md
git commit -m "chore(commercial): F10.2B.2B instalacion local windows y preparacion de publicacion"
git tag -a checkpoint-f10-2b-2b-prepublicacion -m "Revisión auditada previa a publicación comercial en PREPARACION"
```
