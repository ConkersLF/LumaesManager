# Registro de expiración de tokens (`Sección 26`)

- **Estado:** **NO APLICA — CERO TOKENS CUSTODIADOS LOCALMENTE (`heldFlows = 0`, `custody = false`).**
- **Detalle:** Durante `POST /oauth/token` (`2026-12-18T03:43:21.104Z`), Mercado Libre respondió HTTP `200`, pero la validación local de permisos (`scope_unexpected`, longitud `375`) rechazó la respuesta antes de leer ni custodiar `Access Token`, `Refresh Token` o `expires_in`.
- **Consecuencia operativa:** No existe fecha de emisión custodiada ni expiración local que vigilar, y no debe ejecutarse ni planificarse ninguna renovación controlada mientras no exista un flujo `held` válido.
