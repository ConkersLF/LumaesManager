# Cierre conciliado y detención de Egress (`Sección 27`)

- **Estado actual:** No fue necesario ejecutar `CloseAuthWindow` ni `EgressDown` porque `lumaescommercial` nunca abrió `AUTORIZACION_PUNTUAL` y el mediador `egress` todavía no ha sido aprovisionado (`lumaescommercial_egresskey` inexistente, `has_auth_windows=false`).
- **Verificación de conciliación previa (`drain-status`):** ejecutada en vivo sobre PostgreSQL (`mode='PREPARACION'`, `generation=1`, `state='CLOSED_AND_RECONCILED'`, `windows=[]`, `heldFlows=0`, `inFlightExchanging=0`, `uncertainFlows=0`, `unreconciledTokenWindows=0`, `pendingReconciliation=false`, `DRAIN_STATUS_RC=0`).
- **Pendiente de Etapa 2:** Tras habilitar `AddEgress` + `EgressUp` para verificar mTLS en `PREPARACION` en una etapa posterior autorizada, deberá verificarse `CLOSED_AND_RECONCILED` con código de salida `0` y ejecutarse `EgressDown` con `$close3c` conservando `lumaescommercial_egresskey`.
