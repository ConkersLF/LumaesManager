# Revisión independiente de la guía del tercer intento (Sección 27)

**Advertencia:** secuencia operativa planificada para evaluación y futura autorización del propietario. **Ninguno de estos pasos debe ejecutarse ni iniciarse sin cumplir todas las condiciones previas de cierre.**

## Verificación de compatibilidad (`web` vs `api`/`egress` y Compose)

- **`web` (`lumaescommercial:2a`) vs `api` (`3c-identity-49421b6-01`):** `server.cjs`, `common.cjs`, `receiver.cjs`, `schema.sql` y `guard_v3.sql` son idénticos byte a byte. `web` (`presentQuarantineView`) seguirá operando correctamente tras Login/CSRF sin romper el panel (`Cuenta en cuarentena · Identidad validada`, `connectDisabled: true`), aunque sin diferenciar visualmente `held` clásico vs restringido.
- **Brecha detectada en `compose.commercial.identity-3c.yaml` ([`HALLAZGO-01`](hallazgos-seguridad.md)):** al sustituir solo `api` y `egress`, **`migrate` queda en `lumaescommercial:2a`**. Es obligatorio corregir/ampliar el overlay para incluir `migrate` con la misma imagen auditada antes de ejecutar `Verify`, `Backup`, `Rehydrate`, `rekey`, `OpenAuthWindow` o `CloseAuthWindow` sobre una instancia con credenciales 3C.
- **Observación sobre comandos heredados:** no reutilizar a ciegas comandos anteriores al formateo; pasar explícitamente las listas completas `-f compose.commercial.yaml -f compose.commercial.windows.yaml ...` y el parámetro de imagen en `OpenAuthWindow` / `CloseAuthWindow` en `scripts/commercial-control.ps1` (ya que `commercial-control.ps1 -Action OpenAuthWindow` recrea `egress`, `api` y `web` usando `$ExtraComposeFiles`, por lo que **también descartaría `LUMAES_IDENTITY_REVIEW=candidate-3c` si no se inyecta simétricamente mediante un archivo Compose explícito autorizado**).

## Secuencia operativa futura revisada (20 pasos ordenados, sin ejecución)

1. **Confirmación de `H-07`:** el propietario confirma copias externas cifradas verificadas de `.box` (17 y 20 dic), llaves (`C:\Users\Conkers\.lumaes-custodia\`), credencial del túnel y bundle Git.
2. **Recuperación de los 7 contenedores comerciales:** aplicar `plan-recuperacion-comercial.md` (BD `postgres` primero, verificación WAL limpia, `Up`, `VerifyClosed`, `TunnelUp`).
3. **Verificación viva del estado interno:** acreditar `mode = 'PREPARACION'`, `stopped = false`, `generation = 1`, `flows` sin sesiones/tokens inesperados y `api_audit` íntegro.
4. **Verificación del Seller ID:** confirmar coincidencia entre `installation.seller` y la cuenta real objetivo de Mercado Libre.
5. **Confirmación de revocación anterior:** ratificar en cuenta Mercado Libre que los grants previos permanecen revocados.
6. **Verificación de permisos aprobados en DevCenter:** inspeccionar pasivamente configuración visible en DevCenter **sin modificarla**.
7. **Instalación privada de `Client Secret`:** si continúa diferido, ejecutar `commercial-provision.ps1 -Action InstallClientSecret` + `VerifyClientSecret`.
8. **Aprovisionamiento inicial de `egress`:** como `lumaescommercial_egresskey` no existe, ejecutar `commercial-provision.ps1 -Action AddEgress` (crea rol `egress_mediator`, certificados mTLS y aplica `guard_v3.sql`).
9. **Verificación de `egress` y `guard_v3.sql`:** ejecutar `VerifyEgress` y comprobar `consume_egress_call` + `auth_windows` en `PREPARACION`.
10. **Promoción selectiva corregida de imagen auditada:** usar overlay revisado que cubra `api`, `egress` **y `migrate`** (corregido `HALLAZGO-01`), conservando `postgres`, `redis`, `proxy`, `web`, `receiver` y `connector`, verificando hashes esperados dentro de los contenedores promovidos.
11. **Activación explícita y consistente de la candidata ([`HALLAZGO-02`](hallazgos-seguridad.md)):** aplicar un override temporal aprobado por el propietario con `LUMAES_IDENTITY_REVIEW=candidate-3c` simultáneamente en `api` y `egress` (pasado también en `-ExtraComposeFiles` a `commercial-control.ps1` para que `--force-recreate` en `OpenAuthWindow`/`CloseAuthWindow` no pierda la imagen ni el flag) y validar paridad antes de abrir ventana.
12. **Apertura de ventana puntual autorizada:** `commercial-control.ps1 -Action OpenAuthWindow -WindowTtlSec ... -ExtraComposeFiles ...`.
13. **Consentimiento humano único:** el propietario autenticado con `OWNER` + CSRF inicia y autoriza una única vez en Mercado Libre.
14. **Canje único (`POST /oauth/token`):** controlado por `guard_v3.sql` (`token_calls <= 1`) y `identityScope` simétrico.
15. **Consulta única de identidad (`GET /users/me`):** ligada por SHA-256 bearer + `correlationId` + `windowId` + cotejo textual con `seller` y `user_id`.
16. **Custodia restringida / rechazo seguro:** persistencia únicamente en `flows` como `held` (`IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED`, `capabilities=[]`) o `rejected` con inventario cifrado; revisar evidencias offline sin imprimir tokens ni abrir navegador comercial activo.
17. **Cierre normal a `PREPARACION`:** ejecutar `CloseAuthWindow` preservando el override correspondiente sin degradar a imágenes/variables inconsistentes.
18. **Detención de `egress` (`EgressDown`)** y verificación de estado cerrado (`VerifyClosed`).
19. **Conciliación del consumo API (`api_audit` y `auth_windows`)** distinguiendo `egress_mediator` vs `egress_blocked`/`egress_uncertain`.
20. **Respaldo cifrado externo posterior:** ejecutar `commercial-backup.ps1 -Action Backup` y `Verify` usando el servicio `migrate` en imagen candidata (no `:2a`), almacenando el nuevo `.box` separado de su clave (`H-07`).
