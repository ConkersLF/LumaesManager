# F10.2B.2A · Custodia criptográfica

Implementada en `sealKey`, `openKey`, `validateRing`, `ringMarker` de [common.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/common.cjs) y los comandos `rekey` y `stop` de [admin.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/admin.cjs).

## Propiedades verificadas

- **Cifrado autenticado:** AES-256-GCM con IV aleatorio de 12 bytes y tag de 16 bytes.
- **Identificadores versionados (`kid`):** formato `v2.<kid>.<iv>.<body>.<tag>` (y lectura compatible `v1.<iv>.<body>.<tag>` para filas heredadas bajo `k1`). El `kid` queda almacenado en `flows.kid` y en `installation.vault_kid`, y se vincula en el AAD (`<aad>|<kid>`).
- **Contexto AAD:** vincula `installation.id`, `seller`, `app`, `lab`, `redirect_uri`, `generation`, `state_hash` y `kid`, impidiendo trasplantar un token cifrado entre filas, generaciones o instalaciones.
- **Separación de claves:** las claves de `vault_keys`, `pkce` y `client` deben ser distintas entre sí; `pkce` cifra `verifier` y `code` efímeros; `vault_keys` cifra tokens en cuarentena; la clave de respaldo es externa e independiente.
- **Rotación (`rekey`) y pérdida de clave:** `rekey` exige que el anillo incluya todas las claves referenciadas por filas existentes (`openKey` lanza `missing-key` y aborta la transacción sin sobrescribir datos ni generar claves nuevas si falta una clave anterior). Probado con rotación `k1 -> k2` y verificación de rechazo ante ausencia de `k1`.
- **Revocación (`revoke` y `stop`):** borra (`NULL`) `tokens`, `kid`, `code` y `verifier` e invalida la generación en `installation`.
