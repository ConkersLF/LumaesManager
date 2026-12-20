# F10.2B.3B.2 · Pendientes bloqueantes

1. **[PROPIETARIO — Urgente antes de reintentar]:** Revocar privadamente la aplicación **`Lumaes Manager`** desde **Mercado Libre → Mi cuenta → Seguridad → Aplicaciones conectadas** con su cuenta vendedora esperada, debido a que `POST /oauth/token` recibió `HTTP 200` externo sin quedar custodia local utilizable.
2. **[CODEX / REMEDIACIÓN — Candidato a revisión independiente]:** Revisar y corregir [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) (`validateOAuthScopes`: tolerancia a whitespace/formatos reales de Mercado Libre México y diagnóstico saneado diferenciado; más eliminación de registro duplicado `oauth` + `egress_mediator` en `public.api_audit`), reconstruir imagen y validar con pruebas de regresión completas tras el cambio.
3. **[DESPLIEGUE Y AUTORIZACIÓN FUTURA]:** Redesplegar selectivamente `api`, `web` y `egress` con la imagen corregida y reanudar la primera autorización OAuth real hasta lograr:
   - `Cuenta en cuarentena · Identidad validada`
   - `flows`: `1` flujo `held`, `matches=true`, `generation=1`, `tokens IS NOT NULL`
   - `api_audit`: `oauth_exchange` `200` y `users_me` `200` sin duplicados ni extras
   - `CloseAuthWindow` + `EgressDown` en `PREPARACION`
   - Respaldo cifrado posterior verificado en `D:\RespaldosLumaes\` y copia confirmada en Google Drive (con clave aparte).
4. **[BLOQUEADOS HASTA COMPLETAR PUNTO 3]:** Renovación controlada (`F10.2B.4`), consultas comerciales, mensajería y `F13.3` permanecen estrictamente pausadas.
