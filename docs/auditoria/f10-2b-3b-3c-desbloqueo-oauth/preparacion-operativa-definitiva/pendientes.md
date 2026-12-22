# Pendientes concretos para reanudar y concluir la preparación operativa

## 1. Completado en Etapas 1 y 2 (2026-12-22)

1. **`HALLAZGO-OP-01` y `CT-03` resueltos:** agregado `profiles: [egress]` bajo `services.egress` en [`compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) y [`compose.commercial.identity-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.identity-3c.yaml); actualizada la imagen candidata a `lumaescommercial:3c-close-02` (`sha256:4d02c69b...`); retirados `lumaescommercial-egress-1` y `lumaescommercial_default`.
2. **Seller ID corregido sin reinicializar:** implementado y ejecutado `-Action UpdateSeller -SellerId '663071879'` sobre `lumaescommercial`, actualizando los `5` archivos `/keys/*/config` y `installation.seller` (`panel_sessions=1`, `flows=0`, `journal` `rekey/seller_updated`).
3. **Commit local y Etapa 1 completada (`PREPARACION`):** consolidado commit `955a58b` en `main` (`0` secretos, `11/11` etiquetas preservadas) y ejecutados `Up` → `VerifyClosed` → `TunnelUp` → `VerifyClosed` (`rc=0`).
4. **Etapa 2 completada (`PREPARACION`, `NO-GO COMERCIAL`):** ejecutados privadamente `InstallClientSecret` (`CLIENT_SECRET_OK`) y respaldo `lumaescommercial-prep-20261222-seller663071879.box`; ejecutados `AddEgress` (`UPGRADE_V3_OK`), `VerifyEgress` (`EGRESS_FILES_OK`), `EgressUp` con `@($close3c, $review3c)` + `VerifyClosed` (`8/8`) + sonda mTLS `GET /__policy_status` (`candidate-3c`/`scopes-3c-v1`), respaldo post-`AddEgress` verificado (`lumaescommercial-prep-20261222-egress.box`, `2030` B, `schema=c16ZyAKV4zWe`) con copia externa separada confirmada (`H-07` cerrado) y pausa segura **`EgressDown` → `VerifyClosed`** (`7` contenedores activos, `0` puertos, `CLOSED_AND_RECONCILED`, `11` volúmenes preservados).

## 2. Única compuerta restante para una futura fase `F10.2B.3B.4`

1. Emitir autorización expresa específica del propietario para iniciar **`F10.2B.3B.4`** (`EgressUp` → `OpenAuthWindow` con `@($close3c, $review3c)` → consentimiento OAuth puntual → `CloseAuthWindow` → `EgressDown`), manteniendo entretanto **`NO-GO COMERCIAL`**.
