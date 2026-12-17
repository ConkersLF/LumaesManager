# F10.2B.2A.1 · Respaldo completo y recuperación de instalación

Análisis y endurecimiento de [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs), [provision.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/provision.cjs) y [operator.py](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/operator.py).

## Clasificación de artefactos para recuperación ante pérdida de host

| Componente | ¿Debe respaldarse cifrado fuera del servidor? | Motivo técnico |
|---|---|---|
| Base de datos `quarantine` (`installation`, `flows`, `notices`, `journal`, `permissions`, `panel_sessions`, `api_audit`) | **Sí (obligatorio)** | Contiene el historial durable de webhooks, auditoría, concesiones y tokens en cuarentena. |
| Anillo de claves versionadas `vault_keys` + clave `pkce` | **Sí (obligatorio, dentro del sobre cifrado externo)** | Sin `vault_keys` (`k1..kn`) los tokens `held` quedan irrecuperables; el diseño prohíbe regenerarlas. |
| Identidad e invariantes de instalación (`config`: `id`, `app`, `seller`, `lab`, `marker`, `vault_kid`) | **Sí (incluido ahora en formato `2`)** | Vinculados criptográficamente mediante AAD en cada flujo cifrado (`flows.tokens`) y `installation.marker`. |
| Contraseñas SQL de roles (`oauth`, `intake`, `audit`, `archive`, `panel`), PostgreSQL y ACL Redis | **No (reprovisionable)** | `provision.cjs restore` regenera contraseñas CSPRNG nuevas limpias sin afectar el descifrado ni los datos. |
| Certificados mTLS internos (`proxy`/`web`/`api`/`receiver`) y `csrf_key` | **No (reprovisionable)** | Son efímeros internos entre contenedores; se emiten nuevos pares en recuperación limpia. |
| Contraseña operativa `OWNER`, `Client Secret` de Mercado Libre y credencial del túnel Cloudflare | **Custodia separada del propietario** | Nunca salen en el respaldo de base; el propietario los reintroduce interactivamente vía `stdin` al recuperar el host. |

## Ensayos ejecutados y resultados

1. **Verificación de respaldo formato `2` en `lumb2aprivate`:** `backup` + rechazo de clave ajena, clave vacía y sobre truncado + restauración verificada (`restored restore_fa4c7bae84f23a7a 0 536 format= 2 notices= 536`).
2. **Recuperación integral en volúmenes limpios nuevos (`provision.cjs restore` + `migrate` + `guard` + `rehydrate`):** partiendo de respaldo cifrado del entorno sintético (`61` avisos, `10` registros `api_audit`, `8` flujos), se provisionaron **8 volúmenes completamente nuevos vacíos**, se rehidrató PostgreSQL con credenciales/certificados recién generados, quedaron en pie y saludables (`healthcheck.cjs` mTLS OK) los contenedores recuperados `api`, `receiver`, `web` y `proxy` conservando intactos `id`, `61` avisos, `10` auditorías, `8` flujos y estado seguro `STOP` (`stopped=t, mode='DESHABILITADO'`). (`FULL_REHYDRATE_RECOVERY_AND_HEALTH_OK`).
3. **Descifrado de flujo `held` con clave rotada `k2`:** previamente comprobado en `verify` (`restored restore_5eead007fa27ad0a 1 0`); `rehydrate` comparte el mismo bloque verificador `openKey`.

## Alcance honesto

- La recuperación se acreditó entre juegos independientes de volúmenes dentro del mismo host Docker local. No acredita por sí sola un simulacro de desastre físico en VPS externo hasta configurar en `F10.2B.2B` el almacenamiento cifrado automático fuera del servidor.
