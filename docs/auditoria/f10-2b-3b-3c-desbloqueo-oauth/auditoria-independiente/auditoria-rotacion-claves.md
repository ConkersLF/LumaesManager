# Auditoría del bloqueo de rotación de claves (`rekey`) (Sección 20)

## Verificación en [`admin.cjs:183-218`](../../../../infrastructure/commercial/admin.cjs#L183-L218)

Cuando existe al menos una fila en `flows` con `tokens IS NOT NULL`, `rekey` ejecuta dentro de una transacción PostgreSQL `REPEATABLE READ`:
1. Descifra `row.tokens` con `newRing` (`openKey(newRing, aad, row.tokens, row.kid)`).
2. Evalúa `check(!plain.policy, 'restricted-rekey-disabled')` (`línea 192`).
3. Si `plain.policy` es verdadero (por ejemplo `'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`), lanza Error y aborta **antes de actualizar `installation.vault_kid`, `installation.marker`, `journal` o realizar `COMMIT`**.

## Evidencia empírica y evaluación de riesgos

| Aspecto verificado | Resultado / Evidencia | Limitación o hallazgo asociado |
| :--- | :--- | :--- |
| **Bloqueo antes de cambios irreversibles y reversión transaccional** | Verificado en PostgreSQL real (`REKEY_BLOCKED_ATOMICALLY_PASS` en `luma3caudit_iso_113038-pg1`): lanza `restricted-rekey-disabled`, deja `vault_kid = 'k1'` y `marker` inalterados sin alterar filas previas en `flows` ni `flows.scope`. | Ver [`HALLAZGO-06`](hallazgos-seguridad.md): si `flows` tiene filas `rejected` vigentes u otros tokens, **tampoco** pueden rotarse mientras siga viva una fila `held` restringida (`all-or-nothing`). |
| **Prevención de evasión en imagen `lumaescommercial:2a`** | **`admin.cjs` en `:2a` NO contiene `restricted-rekey-disabled`.** | **Crítico ([`HALLAZGO-01`](hallazgos-seguridad.md)):** como [`compose.commercial.identity-3c.yaml`](../../../../infrastructure/docker/compose.commercial.identity-3c.yaml) no actualiza `migrate`, ejecutar `rekey` contra un contenedor `migrate` en `:2a` evadiría el bloqueo. |
| **Atomicidad SQL vs archivos de llaves en volúmenes Docker** | **No resuelta.** `rekey` solo realiza `COMMIT` en PostgreSQL; sincronizar `/keys/admin/vault_keys`, `/keys/api/vault_keys` y `config.marker` ocurre fuera de SQL. `backup` valida marcador antes de exportar (`admin.cjs:232`). | Una caída entre `COMMIT` SQL y sincronización de volúmenes deja ambos almacenes desincronizados (exige `STOP` y conservar ambos llaveros para recuperación). |
| **Validez temporal del diferimiento** | **Aceptable temporalmente para captura puntual**, si el propietario entiende que rotar llaves exigirá revocar previamente la credencial restringida (`revoke` / `stop`) o implementar recifrado completo (incluyendo `unlocked.inventory`) en fase posterior. | Documentado como restricción operativa temporal; no impide aislamiento mientras exista una sola credencial en cuarentena sin vigencia comercial. |
