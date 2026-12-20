# F10.2B.3B.3 · Resumen del segundo intento controlado de autorización OAuth real

**Resultado operativo:** **NO-GO / BLOQUEADO POR RECHAZO LOCAL DE SCOPES (`scope_unexpected`)**  
**Estado comercial final:** `PREPARACION` · `generation = 1` · `stopped = false` · Egreso detenido · Custodia vacía (`heldFlows = 0`).

El 17 de diciembre de 2026 (2026-12-18 UTC) se ejecutó bajo supervisión del propietario el segundo intento controlado de autorización OAuth real para la aplicación `Lumaes Manager` (`1932960715884204`) utilizando la imagen corregida `lumaescommercial:f10-2b-3b-2a` (`sha256:a965c2422c786f3bcfd76d6b971e58cab1e8c08477fc68691272caa27f5896d4`) y la superposición local `$env:LOCALAPPDATA\Lumaes-3B2A-override.yaml`.

## Cronología verificada (UTC)

| Hora (UTC) | Evento | Resultado |
|---|---|---|
| `03:32–03:39` | Controles previos, continuidad y lectura basal `Show-LumaesOAuthSummary` (`max id = 2`), superposición Compose y despliegue selectivo de `api`, `web` y `egress` | Exitoso (`IMAGE_OK`, `CONTINUITY_OK`) |
| `03:39:33.707` | Apertura de ventana `4bd17e7d-547a-4d5f-80f5-018b8da43246` (`AUTORIZACION_PUNTUAL`, TTL 600 s hasta `03:49:33.712Z`) | Activa, servicios `healthy` |
| `03:42:58.699` | Nuevo flujo iniciado por `OWNER` con consentimiento humano en Mercado Libre y callback válido | Callback aceptado (`returned` → `exchanging`) |
| `03:43:21.104` | Único canje `POST /oauth/token` vía `egress_mediator` (`387 ms`, corr `X6XNIoJz5MyL1jTi1Yj14B3V`) | **HTTP 200** externo |
| `03:43:21.146` | Validación en `validateOAuthScopes` (`oauth_internal`, `439 ms`) y log saneado `api` (`length: 375`) | **Rechazo local `scope_unexpected`** |
| `03:43:21.148–149` | `flows` → `rejected` (`scope_unexpected`), `auth_windows` → `consumed` (`token_calls=1`, `me_calls=0`) | Sin `GET /users/me`, sin custodia, sin reintentos |
| `03:44:29–03:44:53` | `CloseAuthWindow`, `VerifyClosed`, captura final de logs y `EgressDown` manteniendo superposición `f10-2b-3b-2a` | `PREPARACION`, `CONTINUITY_FINAL_OK` |

## Conclusión

El intercambio PKCE + Client Secret con Mercado Libre volvió a responder **HTTP 200**, pero el validador actual [oauth.cjs](../../../infrastructure/commercial/oauth.cjs#L30-L47) (`ALLOWED_ML_SCOPES = {'read', 'write', 'offline_access'}`) rechazó la cadena `scope` de **375 caracteres** al contener al menos un permiso distinto a esas tres palabras simples (compatible con scopes granulares URN modernos de Mercado Libre). Se detuvo la actividad sin tercer intento, se cerró normalmente la ventana, se detuvo `egress` y se escala a remediación e inspección independiente por Codex previa revocación externa por parte del propietario.
