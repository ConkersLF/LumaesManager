# F10.2B.2A · Cuarentena OAuth

La cuarentena OAuth separa completamente cualquier autorización inicial de `MarketConnection` (`market_disabled` conservada intacta en la base de pruebas/monolito).

## Almacenamiento en `quarantine`

- **`flows`:** almacena `state` (huella SHA-256), `session_hash`, `browser_hash`, `generation`, `expires`, `verifier` y `code` cifrados con `pkce` (eliminados al completar o fallar), `tokens` cifrados con `vault_keys` + `kid`, `scope`, `identity_id`, `status` (`pending`, `returned`, `exchanging`, `held`, `rejected`, `uncertain`, `revoked`), `reason`, `created` y `updated`.
- **`permissions`:** ticket de concesión puntual de un solo uso (`ticket` como huella SHA-256, `session_hash`, `generation`, `expires`, `consumed`, `state` FK).
- **`journal`:** trigger `record_change()` (`SECURITY DEFINER`) registra categorías saneadas, `generation` y `reason`, sin almacenar tokens, códigos ni parámetros.

## Inaccesibilidad garantizada

- Ningún trabajador comercial, consumidor de ventas, agente F13, motor de decisiones o transmisor existe en `lumaescommercial`.
- `intake` (`receiver`) y `audit` no tienen `SELECT` sobre `flows` ni `permissions`.
- `panel` (`web`) solo lee `status`, `reason`, `identity_id`, `created`, `updated` en `flows`.
- Validar identidad (`held`) no dispara consultas de ventas ni modifica `MarketConnection`.
