# Pendientes concretos para reanudar y concluir la preparación operativa

## 1. Completado en la intervención posterior (2026-12-22)

1. **`HALLAZGO-OP-01` y `CT-03` resueltos:** agregado `profiles: [egress]` bajo `services.egress` en [`compose.commercial.close-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.close-3c.yaml) y [`compose.commercial.identity-3c.yaml`](../../../../../infrastructure/docker/compose.commercial.identity-3c.yaml); actualizada la imagen candidata a `lumaescommercial:3c-close-02` (`sha256:4d02c69b...`); retirados `lumaescommercial-egress-1` y `lumaescommercial_default`.
2. **Seller ID corregido sin reinicializar:** implementado y ejecutado `-Action UpdateSeller -SellerId '663071879'` sobre `lumaescommercial`, actualizando los `5` archivos `/keys/*/config` y `installation.seller` (`panel_sessions=1`, `flows=0`, `journal` `rekey/seller_updated`).
3. **Etapa 1 completada (`PREPARACION`):** ejecutados **`Up` (`rc=0`) → `VerifyClosed` (`rc=0`) → `TunnelUp` (`rc=0`) → `VerifyClosed` (`rc=0`)** (`7` contenedores activos, `0` puertos publicados, sin `egresskey`).

## 2. Etapa 2 y respaldos pendientes (requieren ejecución/autorización del propietario)

1. Generar privadamente un **nuevo respaldo `.box` verificado** ya con `seller='663071879'` (pues `lumaescommercial-prep-20261221-recup.box` conserva el Seller anterior `1932960715884204`) y confirmar resguardo externo separado de clave y copias `.box`.
2. Opcionalmente autorizar nuevo checkpoint local Git para consolidar `3c-close-02` y `UpdateSeller` sobre `110c427`.
3. Ejecución privada de `InstallClientSecret` + `VerifyClientSecret` con `$close3c`.
4. Ejecución controlada de `AddEgress` + `VerifyEgress` con `$close3c` (creando `lumaescommercial_egresskey`, `guard_v3.sql`, `auth_windows` y rol `egress_mediator`).
5. `EgressUp`, verificación simétrica mTLS `GET /__policy_status` con `@($close3c, $review3c)` y confirmación expresa de `Alternativa A` en `PREPARACION`.
6. Nuevo respaldo comercial cifrado post-`AddEgress` (`Backup` + `Verify` con clave separada externa) y cierre/detención de Egress (`EgressDown` tras `CLOSED_AND_RECONCILED`, `rc=0`).
7. Mantener **`NO-GO COMERCIAL`** hasta autorización específica de `F10.2B.3B.4`.
