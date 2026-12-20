# Handoff · F10.2B.3A -> F10.2B.3B (Primera autorización OAuth real)

## Estado de salida de F10.2B.3A

- **Instalación comercial viva (`lumaescommercial`):** operativa en `ML_MODE=PREPARACION`, `CLIENT_DEFERRED` (`CLIENT_EXISTS=false`), `stopped=false`, `generation=1`, cero avisos, cero flujos OAuth, cero auditoría de egreso (`VerifyClosed` en verde, `ACTIVE_CONTAINERS=34`, `rem.lumaes.store` y `27` contenedores del propietario intactos).
- **Entorno sintético validado (`b3asynth` + `b3arec`):** probado ciclo completo `AddEgress -> EgressUp -> InstallClientSecret -> OpenAuthWindow -> OAuth/PKCE + mTLS egress + /users/me -> CloseAuthWindow -> backup/verify/rehydrate` junto con `774/774` Vitest, `79/79` escenarios, `13/13` POSIX y `14/14` escenarios Chromium.
- **Estado de autorización externa:** **NO autorizado todavía** iniciar `F10.2B.3B` ni `F13.3`.

## Qué sigue al autorizar F10.2B.3B

1. Verificar estado de `lumaescommercial_egresskey` (ver [`pendientes.md`](./pendientes.md)) y confirmar disponibilidad del respaldo previo vigente en `G:\Mi unidad\RespaldosLumaes\`.
2. Ejecutar [`guia-propietario.md`](./guia-propietario.md) pasos 1–5 (`AddEgress`, `EgressUp`, `InstallClientSecret` presencial sin chat, recreación selectiva de `api`, `OpenAuthWindow`, autorización humana única en Mercado Libre México, validación de identidad, `CloseAuthWindow` no destructivo y respaldo cifrado post-OAuth).
3. Validar que `quarantine.api_audit` registre únicamente `oauth_exchange` (`POST /oauth/token`) y `users_me` (`GET /users/me`) sin fugas ni tráfico comercial adicional, manteniendo `market_disabled`, `ML_MODE=PREPARACION` tras cerrar la ventana y `F13.3` pausada.
