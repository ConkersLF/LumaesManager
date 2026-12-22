# Verificación de respaldo, validación y rehidratación (`Sección 19`)

Dentro del recorrido integral `None` (`lc3b8fb315d6`, ejecutado con `lumaescommercial:3c-close-01`) se verificó el ciclo completo de `Backup`, `Verify` y `Rehydrate` tras acumular `3` autorizaciones `held` válidas (`windows` `df6a5208...`, `445c1c0b...`, `141b89f3...`).

## 1. Evidencias directamente observadas

- **Estado previo al respaldo:** `CLOSED_AND_RECONCILED`, `heldFlows: 3`, `inFlightExchanging: 0`, `uncertainFlows: 0`, `unreconciledTokenWindows: 0`, `pendingReconciliation: false`.
- **`Verify` en base temporal aislada:** `restored restore_744fa5afe1f6859a 3 0 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=false`, emisión `BACKUP_VERIFY_OK`.
- **`Rehydrate` en Postgres independiente (`lc3b8fb315d6restore-pg`):** `rehydrated quarantine 3 0 format=2 schema=c16ZyAKV4zWe mode=PREPARACION gen=1 deferred=false` seguido de **`REHYDRATED_CLOSED_3_LINKS`**, acreditando igualdad criptográfica exacta antes y después (`e0f8cb85ddf7e94a...` / `99f22c47da473506...`) de los `3` enlaces `auth_windows.close_reason='flow:'||flows.state` y la preservación íntegra de:
  - `mode = 'DESHABILITADO'` y `stopped = true` posteriores a rehidratación (`admin.cjs:393`);
  - sobres restringidos (`policy='IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'`, `capabilities=[]`, `evidence.version='scopes-3c-v1'`, `admin.cjs:378-380`);
  - revocación de `panel_sessions`;
  - compatibilidad con formato `2` existente y cero habilitación de renovación (`refresh_token`), ventas, mensajería ni agentes `F13`.
- **Herramientas administrativas:** tanto `admin.cjs` en `Verify`/`Rehydrate` como el contenedor de restauración utilizaron explícitamente `lumaescommercial:3c-close-01`. No se abrió ningún respaldo `.box` privado del propietario ni se tocó `lumaescommercial`.
