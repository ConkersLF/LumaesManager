# Inventario del contenido del respaldo y elementos reprovisionables

El respaldo generado por `scripts/commercial-backup.ps1 -Action Backup` (`admin.cjs backup`) produce una única envolvente cifrada autenticada `.box` (`v1.<iv>.<body>.<tag>`) independiente de rutas de Windows.

## 1. Qué incluye exactamente el respaldo cifrado (`.box`)

| Elemento dentro del JSON sellado | Origen | Finalidad en recuperación | Sensibilidad |
|---|---|---|---|
| `format: 2` y `manifest` | Metadatos de exportación | `backup_version: 2`, `schema_checksum`, `client_deferred`, `mode`, `generation`, `stopped`, `app`, `lab`, `tables` | No secreto |
| `config` | `installation` en DB | `version`, `id` (UUID instalación), `app`, `seller`, `lab`, `marker`, `vault_kid` | Privado de negocio (`seller`) |
| `dump.installation` | Tabla `public.installation` | Singleton de identidad, generación, bandera `stopped`, checksum SQL y `marker` | Privado de negocio |
| `dump.flows` | Tabla `public.flows` | Solicitudes OAuth, `state`, consumos y tokens cifrados con `vault_keys` | Crítico (contiene tokens cifrados si existen) |
| `dump.notices` | Tabla `public.notices` | Avisos de webhook en cuarentena durable y conteo de duplicados | Operativo/cuarentena |
| `dump.journal` | Tabla `public.journal` | Bitácora append-only de cambios de estado, `stop` y `rekey` | Auditoría |
| `dump.permissions` | Tabla `public.permissions` | Concesiones de autorización puntual | Auditoría/seguridad |
| `dump.panel_sessions` | Tabla `public.panel_sessions` | Registro histórico de sesiones administrativas (revocado en restauración) | Auditoría |
| `dump.api_audit` | Tabla `public.api_audit` | Registro saneado de egreso externo | Auditoría |
| `vault_keys` y `vault` | Volumen `admin` (`/run/secrets/vault_keys`) | Llavero completo de claves AES-256-GCM versionadas (`kid -> clave 32B`) | **Crítico (material criptográfico)** |
| `pkce` | Volumen `admin` (`/run/secrets/pkce`) | Secreto de vínculo PKCE (`32B`) parte del `marker` criptográfico | **Crítico (material criptográfico)** |

## 2. Qué se excluye intencionalmente y cómo se recupera o reprovisiona

| Elemento excluido del `.box` | Cómo se maneja en una recuperación / nuevo servidor | Justificación de seguridad |
|---|---|---|
| **Clave de recuperación (`32 bytes` base64url)** | Custodiada aparte por el propietario; introducida por `stdin` en `Verify`/`Rehydrate` | Evita que un atacante con el `.box` pueda descifrar tokens o `vault_keys` |
| **Contraseña de usuario `OWNER` (`salt`/`digest`)** | Se establece una nueva contraseña segura (`>=20` caracteres) durante `Rehydrate` (`provision restore`) | Reduce superficie ante compromiso previo |
| **`Client Secret` de Mercado Libre** | Se reintroduce por consola (`InstallClientSecret` / `Rehydrate`) o se difiere explícitamente con `-DeferClient` mientras el ambiente siga en `PREPARACION` | Evita duplicar el secreto del canal en repositorios de copia si aún no se vinculó o si se custodia aparte |
| **Credencial del túnel Cloudflare (`tunnel.json`)** | Se instala por separado mediante `InstallTunnelJson` (o se crea nuevo túnel en caso de reemplazo de host) | Aislamiento de identidad de red |
| **Certificados mTLS internos y contraseñas internas DB/Redis/CSRF** | Regenerados automáticamente desde cero con `256` bits aleatorios por `provision restore` en cada volumen | Rotación limpia automática sin reutilizar credenciales internas del host anterior |
| **Redis (`redisdata`)** | No contiene datos durables (`--save "" --appendonly no`); inicia vacío y seguro | Ningún flujo o sesión efímera debe sobrevivir a una pérdida de host |
| **Contenedores, códigos fuente y esquemas SQL** | Provenientes de la revisión reproducible de Git (`Dockerfile` + `compose.commercial*.yaml` + `schema.sql` + `guard_v2.sql`) | Reproducible mediante revisión auditada |
| **Volúmenes ajenos (`rem.lumaes.store`, `Guacamole`, `lumaf12local`, `lumaes-manager`, `lumaui102`, `lumb2aprivate`, `lumaaudit*`)** | Estrictamente excluidos (`lumaescommercial` usa proyecto y role `archive` aislados sobre BD `quarantine`) | Cero contaminación con testing F12 o servicios del propietario |
