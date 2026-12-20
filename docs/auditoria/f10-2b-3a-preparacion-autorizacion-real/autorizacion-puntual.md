# Mecanismo de autorización puntual (`AUTORIZACION_PUNTUAL`)

## 1. Requisitos de activación implementados

El navegador del panel administrativo (`web` / rol SQL `panel`) **carece por completo de permisos** para habilitar `AUTORIZACION_PUNTUAL`, modificar `installation.mode` o crear filas en `auth_windows`. Abrir la autorización puntual requiere obligatoriamente intervención administrativa por CLI (`OpenAuthWindow`):

1. **Verificación de precondiciones reales (`provision.cjs`):** `commercial-control.ps1 -Action OpenAuthWindow` verifica primero que `/keys/api/client` (`check-client`) y `/keys/egress/*` (`check-egress`) existan con dueño `1000:1000` y modo `0400`.
2. **Creación atómica de ventana (`admin.cjs open-auth`):**
   - Exige `!installation.stopped` e `installation.mode === 'PREPARACION'`.
   - Expira cualquier ventana previa vencida y rechaza si ya existe otra ventana `active`.
   - Acota la vigencia `WindowTtlSec` estrictamente entre **`60` y `900` segundos** (valor predeterminado: `600` s = 10 min).
   - Inserta en `auth_windows` una fila única ligada al `generation` y `seller` vigentes, autorizando únicamente `ARRAY['oauth_exchange','users_me']`, con límite `token_calls <= 1` y `me_calls <= 1`.
   - Cambia `installation.mode` a `'AUTORIZACION_PUNTUAL'` e inserta auditoría `'auth_opened'` en `journal`.
3. **Aplicación controlada sin reiniciar el receptor:** `OpenAuthWindow` recrea únicamente `egress`, `api` y `web` con `ML_MODE=AUTORIZACION_PUNTUAL`, manteniendo en ejecución ininterrumpida a `receiver`, `proxy`, `postgres`, `redis` y `connector`.

## 2. Vinculación con sesión `OWNER` y controles de término

- **`#btn-start` condicional en UI (`server.cjs`):** incluso cuando `ML_MODE=AUTORIZACION_PUNTUAL`, `web` consulta `auth_windows` y solo renderiza `#btn-start` ("Autorizar puntual") si existe una ventana `active` sin consumir (`token_calls = 0`) ni expirada. Una vez consumido el canje o expirada la ventana, el botón vuelve automáticamente a `disabled`.
- **Consumo y expiración:**
  - Si expira `auth_windows.expires_at`, tanto `oauth.gate()` como `consume_egress_call()` rechazan con `grant_expired` y marcan `status='expired'`.
  - Si ocurre `POST /logout`, `panel_sessions.revoked = true` anula la sesión `OWNER` e impide confirmar o revocar flujos existentes (`401`).
  - Si el flujo se revoca (`POST /integracion/mercadolibre/revoke`) o el propietario ejecuta `CloseAuthWindow` o `EmergencyStop`, toda operación nueva queda bloqueada (`403`).
- **Estado actual:** En `F10.2B.3A` **no** se ha abierto ninguna ventana real en `lumaescommercial`.
