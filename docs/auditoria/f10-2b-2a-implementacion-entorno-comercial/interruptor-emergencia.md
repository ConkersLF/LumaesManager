# F10.2B.2A · Interruptor de emergencia (STOP)

Implementado en `admin.cjs stop` y respetado por `server.cjs` y `oauth.cjs`, conservando intactos `STOP`, `SNAPSHOT` y `market_disabled` en el entorno de pruebas.

## Efectos efectivos de `stop`

1. Actualiza `installation SET stopped = true, generation = generation + 1, mode = 'DESHABILITADO'`.
2. Revoca en cuarentena todos los flujos no revocados (`UPDATE flows SET status='revoked', tokens=NULL, kid=NULL, code=NULL, verifier=NULL, reason='stop' WHERE status<>'revoked'`).
3. Revoca todas las sesiones administrativas activas (`UPDATE panel_sessions SET revoked=true`).
4. Inserta un evento `'stop'` en `journal` sin eliminar `notices` ni el historial de auditoría.
5. `web` rechaza nuevas autenticaciones (`POST /login` → `403`) y sesiones previas (`401`); `oauth.cjs` (`gate()` / `change()`) falla cerrado ante `stopped = true` o cambio de `generation`.
6. `receiver` continúa conservando avisos válidos entrantes (`200` tras commit en `notices`) sin activar consumidores ni consultas externas.

## Ventanas residuales y alcance

- Si una solicitud HTTP de intercambio saliente ya hubiese partido en una futura fase autorizada antes de que PostgreSQL confirme `stop`, la verificación posterior previa al guardado final (`change()`) aborta el alta y marca el flujo como `uncertain` / `revoked`.
- **Alcance:** la coordinación distribuida multi-host de F13.5 y F13.7 permanece abierta y no se declara resuelta en F10.2B.2A.
- No afecta a `lumaes-manager`, `lumaf12local`, `Guacamole`, `rem.lumaes.store` ni otros contenedores del propietario.
