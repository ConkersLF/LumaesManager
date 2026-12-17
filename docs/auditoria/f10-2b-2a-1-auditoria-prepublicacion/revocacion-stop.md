# F10.2B.2A.1 · Revocación y comportamiento del interruptor STOP

Verificado en código ([admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs), [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs), [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs)) y probado en navegador real Chromium (`BRW_REVOKE_OK` y `BRW_STOP_DURING_AUTH_OK`).

## Distinción obligatoria de efectos

| Mecanismo | Bloqueo nuevas operaciones | Revoca sesión admin | Borra tokens locales | Revoca permiso en Mercado Libre |
|---|---|---|---|---|
| `POST /integracion/mercadolibre/revoke` (`oauth.revoke`) | Bloquea flujo actual (`revoked`) | No | **Sí** (`tokens=NULL, kid=NULL, code=NULL, verifier=NULL`) | **No** (solo borra copia local cifrada) |
| `operator.py stop` / `admin.cjs stop` | **Sí** (`stopped=true`, `generation+1`, `mode='DESHABILITADO'`) | **Sí** (`panel_sessions.revoked=true`, `/login -> 403`) | **Sí** (todos los flujos no revocados pasan a `revoked` con material nulo) | **No** (Mercado Libre no recibe llamada automática al ejecutar `STOP`) |
| `POST /logout` | No afecta `installation` ni `STOP` | **Sí** (`panel_sessions.revoked=true` + expira `__Host-owner`) | No borra flujos `held` previos; invalida flujos en curso ligados a esa sesión (`401` al volver) | **No** |
| Revocación externa del propietario en Mercado Libre | Invalida `access`/`refresh` en ML (`401`/`invalid_grant` futuros) | Independiente | Independiente (requiere `revoke`/`STOP` local) | **Sí** |

> **Advertencia crítica:** Eliminar o revocar tokens en PostgreSQL local **no revoca automáticamente la autorización concedida a la app `1932960715884204` dentro de la cuenta del vendedor en Mercado Libre**.

## Procedimiento futuro para que el propietario revoque en Mercado Libre

1. Iniciar sesión en la cuenta vendedora de **Mercado Libre México**.
2. Acceder a **Mis datos → Seguridad → Mis aplicaciones conectadas**.
3. Ubicar **Lumaes Manager** (`lumaesmanager`) y seleccionar **Borrar** o **Desvincular**.
4. Activar paralelamente `operator.py stop` en el servidor comercial para sellar sesiones y tokens locales sin depender únicamente de terceros.

## Operaciones en curso, resultados inciertos y no reactivación automática

- Si durante un intercambio `POST /oauth/token` ocurre timeout, caída de red, discrepancia PKCE o error `4xx/5xx`, `oauth.finish()` **no reintenta automáticamente**; transiciona `flows.status` a `uncertain` (`Error`) y borra `code`/`verifier`.
- Si `STOP` se dispara antes o durante la respuesta de red en `egress.cjs`, tanto `egress.cjs` como `oauth.change()` (comprobando `generation=(SELECT generation FROM installation WHERE NOT stopped)`) abortan el guardado final en cuarentena.
- Después de ejecutar `STOP`, `installation` permanece en `stopped=true` y `mode='DESHABILITADO'` de forma indefinida; el sistema **nunca reactiva el entorno automáticamente** al reiniciar contenedores (`restart`).
