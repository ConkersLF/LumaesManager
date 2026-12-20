# Cierre de la ventana de autorización y conservación de custodia

En `F10.2B.3A` se diseñó, implementó y validó la diferencia operativa entre cinco acciones que anteriormente corrían riesgo de confundirse con `EmergencyStop`:

| Operación | Comando | `installation.mode` | `stopped` | `generation` | Tokens `held` | Flujos `pending`/`returned` | Sesiones `OWNER` | Notificaciones `notices` y `api_audit` |
|---|---|---|---|---|---|---|---|---|
| **1. Consumo automático tras canje** | Interno al concluir `finish()` | Permanece temporalmente en `AUTORIZACION_PUNTUAL` | `false` | Sin cambio | **Conservados (`v2.k1`)** | No aplica al flujo finalizado | Intactas | Intactas |
| **2. Cierre normal de ventana** | `commercial-control.ps1 -Action CloseAuthWindow` (`admin.cjs close-auth`) | Regresa a **`PREPARACION`** | `false` | **Sin cambio (`1`)** | **Conservados e íntegros** (`held`) | Revocados (`window_closed`) | Intactas | Intactas (`journal: auth_closed`) |
| **3. Pausa de egreso** | `commercial-control.ps1 -Action EgressDown` | Permanece en `PREPARACION` | `false` | Sin cambio | **Conservados e íntegros** | Según estado previo | Intactas | Intactas |
| **4. Revocación puntual de flujo** | `#btn-revoke` en panel (`/integracion/mercadolibre/revoke`) | Sin cambio hasta `CloseAuthWindow` | `false` | Sin cambio | Eliminados solo para ese flujo (`revoked`, `owner_revoked`) | Si aplica | Intactas | Intactas (`journal: revoked`) |
| **5. Corte de emergencia destructivo** | `commercial-control.ps1 -Action EmergencyStop` (`admin.cjs stop`) | **`DESHABILITADO`** | **`true`** | **Incrementado (`+1`)** | **Destruidos (`tokens=NULL`)** | **Todos revocados (`stop`)** | **Todas revocadas** | Conservadas + contenedor `connector` y `egress` detenidos |

**Revocación externa en Mercado Libre:** Eliminar tokens localmente en cuarentena (`revoked` o `EmergencyStop`) **no** revoca automáticamente el permiso otorgado dentro de Mercado Libre; para anular el consentimiento en el proveedor el propietario debe acudir al panel de seguridad / aplicaciones vinculadas de su cuenta de Mercado Libre además de ejecutar el corte local.

**Verificación empírica:** En `b3asynth`, tras obtener un flujo `held` e insertar un flujo `pending` paralelo, `CloseAuthWindow` revocó el flujo inconcluso (`window_closed`), devolvió el sistema a `PREPARACION` sin incrementar `generation` (`1`), ocultó `#btn-start` dejando `Conectar` deshabilitado y conservó intactos los tokens cifrados `held`, los `5` avisos en `notices` y el registro `api_audit`, contrastando luego con `EmergencyStop` (`true|2|DESHABILITADO|0`).
