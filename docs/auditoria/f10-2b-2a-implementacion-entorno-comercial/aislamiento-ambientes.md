# F10.2B.2A · Aislamiento entre ambientes

El entorno comercial `lumaescommercial` no reutiliza ningún recurso de desarrollo, testing o administración remota.

| Dimensión | Testing / F12 (`lumaaudit*`, `lumaf12local`, `lumaes-manager`) | Comercial (`lumaescommercial`) |
|---|---|---|
| Base de datos | `lumaes` / `lumaes_test` (18 migraciones + f131/f132) | `quarantine` (`schema.sql` + `guard.sql` + `guard_v2.sql`) |
| Volúmenes | `*_pgdata`, `*_testpg`, `*_testredis`, `*_engraving` | `lumaescommercial_{pgdata,redisdata,pgkey,rediskey,admin,webkey,proxykey,apikey,receiverkey}` |
| Redis | Cola BullMQ, sesiones F04, estado OAuth `testing:` | Exclusivo para `flow:*` TTL en cuarentena; sin BullMQ |
| Credenciales | `.local/*/private.env`, `admin.private.json`, `F05_SECRET`, `F07_SECRET` | Aprovisionadas por `provision.cjs` en volúmenes separados por rol |
| Redes | `private`, `backend`, `simulator`, `10.247.134.0/24` | 9 redes internas exclusivas (`edge`, `front`, `intake`, `callback`, `panel`, `data`, `inbox`, `cache`, `paneldb`) |
| Extensiones F13 | `f131.sql` y `f132.sql` en testing | Ausentes por diseño |

## Verificación de instalación limpia

En una instalación vacía nueva con `lab=false` (`app=1932960715884204`), se comprobó tras `migrate` + `guard`: `flows=0`, `notices=0`, `permissions=0`, `journal=0`, `panel_sessions=0`, `stopped=false`, `mode='PREPARACION'`, sin tablas de ventas, órdenes, personalización ni trabajos de producción.
