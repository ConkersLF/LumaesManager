# F10.2B.2A · Flujo OAuth 2.0 y PKCE

Implementado en [oauth.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/oauth.cjs) (`coordinator.begin`), validado contra RFC 7636 S256 y la documentación oficial de Mercado Libre México (`https://auth.mercadolibre.com.mx/authorization`).

## Controles de inicio (`begin`)

1. Exige actor `owner === true`, `origin === 'https://manager.lumaes.store'`, `sec-fetch-site === 'same-origin'`, sesión activa y token `csrf` coincidente con la concesión puntual.
2. Verifica `gate()`: `grant.mode === 'AUTORIZACION_PUNTUAL'`, expiración vigente, `seller` coincidente, `NOT stopped` y `generation` vigente en `installation`.
3. Genera `state`, `browser` y `verifier` aleatorios de 32 bytes CSPRNG.
4. Registra `flow:<hash(state)>` en Redis (`SET ... EX 120 NX`, fallo seguro si Redis no responde) e inserta `flows` (`pending`) + `permissions` (`ticket` único) en PostgreSQL.
5. Construye URL exacta: `https://auth.mercadolibre.com.mx/authorization?response_type=code&client_id=<app>&redirect_uri=https%3A%2F%2Fapi.lumaes.store%2Fauth%2Fmercadolibre%2Fcallback&state=<state>&code_challenge=<S256(verifier)>&code_challenge_method=S256`.

En `ML_MODE=PREPARACION` (entorno real actual), este flujo no está conectado a tráfico real y el botón de conexión en `/integracion/mercadolibre` permanece deshabilitado.
