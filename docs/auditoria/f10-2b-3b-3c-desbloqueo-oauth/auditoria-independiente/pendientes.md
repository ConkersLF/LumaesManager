# Pendientes posteriores a la auditoría independiente

## 1. Condiciones imprescindibles antes de autorizar recuperación o tercer consentimiento

1. **Confirmación de `H-07` por el propietario:** copias cifradas externas verificadas por SHA-256 y separadas entre respaldos `.box` (`D:\RespaldosLumaes\`), llaves (`C:\Users\Conkers\.lumaes-custodia\`), credencial del túnel Cloudflare y bundle Git.
2. **Recuperación controlada de `lumaescommercial`:** levantar `postgres` primero, validar recuperación WAL limpia, verificar estado vivo (`PREPARACION`, Gen 1, `Client Secret` diferido), levantar `Up` + `VerifyClosed` y verificar túnel Cloudflare ([`plan-recuperacion-comercial.md`](plan-recuperacion-comercial.md)).
3. **Resolución de [`HALLAZGO-01`](hallazgos-seguridad.md):** incluir `migrate` en el overlay candidato de Compose (o construir superposición revisada) para que `Verify`, `Backup`, `Rehydrate` y el bloqueo `rekey` se ejecuten con código 3C y nunca bajo `lumaescommercial:2a`.
4. **Resolución de [`HALLAZGO-02`](hallazgos-seguridad.md):** garantizar validación y propagación simétrica obligatoria de `LUMAES_IDENTITY_REVIEW=candidate-3c` en **ambos** servicios (`api` y `egress`) y en `scripts/commercial-control.ps1 -ExtraComposeFiles`, impidiendo iniciar una ventana si uno de los dos carece del flag.
5. **Revisión previa del riesgo del 3er intento ([`HALLAZGO-05`](hallazgos-seguridad.md)):** decisión consciente del propietario sobre la gramática `shape` actual vs el formato histórico real desconocido de 375 caracteres.
6. **Aprovisionamiento comercial previo al consentimiento:** instalar privadamente el `Client Secret` (`InstallClientSecret`), aprovisionar `egress` (`AddEgress`) y verificar `guard_v3.sql` cuando el propietario autorice expresamente esa etapa.
7. **Conservación de laboratorios detenidos:** mantener detenidos y con su almacenamiento intacto los entornos sintéticos `lumaaudit155`, `luma3caudit_codex_*` y `luma3caudit_iso_*` hasta recibir autorización explícita para limpieza.

## 2. Hallazgos diferibles al ciclo siguiente (antes de pasar de cuarentena `held` a operación real)

- **`HALLAZGO-03`:** corregir clasificación `oauth.cjs:336` (`user_id` divergente en `/oauth/token` y fallos estructurales hacia `rejected` con diagnóstico en lugar de `uncertain`).
- **`HALLAZGO-04`:** añadir rechazo explícito de nombres JSON duplicados en `oauth.cjs:298` y `egress.cjs:467` (homólogo a `receiver.cjs:30`).
- **`HALLAZGO-06`:** implementar mecanismo CLI o columna de diagnóstico separada para inspeccionar alcances capturados en `held` sin exponer tokens vivos, y diseñar rotación `rekey` integral para sobres restringidos y su caducidad de 7 días.
- **`HALLAZGO-07`:** ratificar formalmente si `CloseAuthWindow` blando (`< 30 s`) debe impedir persistencia `held` de `/users/me` en vuelo o mantener política actual.
- **`HALLAZGO-08`:** ajustar margen temporal de `createMediatedTransport` (`server.cjs:148`) por encima del presupuesto del mediador.
- **Externo Mercado Libre:** continúa sin acreditación oficial el catálogo granular ni ticket abierto (bloqueado por *Developer Partner Program*).
- **`H-06` (`apps/api/src/market/connection.ts`):** mantener sin cambios hasta acreditar scopes oficiales.
