# Guía final de preparación operativa (posterior, sujeta a autorización expresa)

> [!CAUTION]
> Ninguno de los pasos de esta guía fue ejecutado en producción ni autoriza iniciar un nuevo consentimiento real con Mercado Libre. Separa de manera estricta la **preparación operativa** (pasos 1–13) de cualquier **autorización puntual futura** (paso 14). Ante cualquier discrepancia de PostgreSQL (WAL, estado de `installation`, divergencia de checksum o generación), **DETENER la recuperación**, **PRESERVAR volúmenes `pgdata`/`*key` y evidencia**, diagnosticar en solo lectura y solicitar autorización antes de restaurar o ejecutar `EmergencyStop`.

## Fase A — Preparación operativa controlada (ML_MODE=PREPARACION, cero OAuth)

1. **Confirmación de custodia externa (`H-07`):** El propietario verifica y confirma manualmente copias cifradas externas separadas para `D:\RespaldosLumaes\*.box` y el material privado en `C:\Users\Conkers\.lumaes-custodia\` (claves de recuperación, credencial del túnel y bundle Git). Nunca ubicar respaldos ni secretos dentro del repositorio.
2. **Desbloqueo de unidad y recuperación controlada de `postgres`:** Con `D:` desbloqueada y Docker Desktop Linux activo, inspeccionar logs de `lumaescommercial-postgres-1` antes de levantar solo `postgres` con el overlay coherente:
   ```powershell
   $id3c = 'D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml'
   docker compose -p lumaescommercial -f infrastructure\docker\compose.commercial.yaml -f infrastructure\docker\compose.commercial.windows.yaml -f $id3c --profile prepare up -d --wait postgres
   ```
   Si `postgres` reporta inconsistencia o fallo de arranque: detener, capturar logs y respaldar/preservar volúmenes antes de decidir cualquier `Rehydrate` aislado.
3. **Verificación viva del estado interno PostgreSQL:** Consultar en solo lectura `installation` (`mode`, `generation`, `stopped`, `checksum`), `flows` y `api_audit` sin modificar filas ni lanzar `EmergencyStop` automáticamente. Confirmar también la presencia del volumen `pgdata` vs lo histórico esperado.
4. **Recuperación controlada de los servicios en `PREPARACION`:**
   ```powershell
   .\scripts\commercial-control.ps1 -Action Up -ExtraComposeFiles $id3c
   .\scripts\commercial-control.ps1 -Action VerifyClosed -ExtraComposeFiles $id3c
   ```
   Confirmar `0` puertos publicados al host y `ML_MODE=PREPARACION` en los servicios activos.
5. **Recuperación y comprobación del túnel Cloudflare comercial:** Confirmar vigencia de `tunnel.json` / credenciales externas y ejecutar `TunnelUp` (`.\scripts\commercial-control.ps1 -Action TunnelUp -ExtraComposeFiles $id3c`), verificando que la ruta pública devuelva `404` en raíz y solo red interna a `proxy:8443` (`/integracion/mercadolibre` protegido detrás de Cloudflare Access con botón Conectar deshabilitado).
6. **Validación de `Seller ID`:** Contrastar en solo lectura `installation.seller` y configuración de la aplicación aprobada en DevCenter antes de continuar.
7. **Confirmación de revocación anterior:** Mantener acreditada la revocación previa confirmada por el propietario en Mercado Libre y asegurar que no exista ninguna autorización activa inadvertida.
8. **Instalación privada del `Client Secret`:** Solo cuando el propietario autorice esta etapa, introducir el secreto por entrada segura sin eco (`ZeroFreeBSTR`) mediante:
   ```powershell
   .\scripts\commercial-provision.ps1 -Action InstallClientSecret -ExtraComposeFiles $id3c
   ```
9. **Aprovisionamiento del mediador (`AddEgress` + volumen `egresskey`):** Crear el volumen privado y credenciales mTLS entre `api` y `egress`:
   ```powershell
   .\scripts\commercial-provision.ps1 -Action AddEgress -ExtraComposeFiles $id3c
   .\scripts\commercial-provision.ps1 -Action VerifyEgress -ExtraComposeFiles $id3c
   ```
10. **Verificación de `guard_v3` y estado SQL:** Confirmar existencia de `auth_windows`, rol `egress_mediator` y función `consume_egress_call` ejecutada por `AddEgress`, más `VerifyProvision` (`-ExtraComposeFiles $id3c`).
11. **Despliegue selectivo coherente y respaldo de referencia previo a ventana:** Ejecutar un nuevo respaldo cifrado verificado con el overlay 3C antes de abrir cualquier ventana:
    ```powershell
    .\scripts\commercial-backup.ps1 -Action Backup -DestinationPath "D:\RespaldosLumaes\lumaescommercial-prep-$(Get-Date -Format 'yyyyMMdd-HHmmss').box" -ExtraComposeFiles $id3c
    ```
12. **Verificación de API, Egress y herramientas administrativas:** Levantar `egress` aún cerrado en `PREPARACION` (`.\scripts\commercial-control.ps1 -Action EgressUp -ExtraComposeFiles $id3c`) y validar con `VerifyClosed` que los `7` servicios Node corren la misma imagen `lumaescommercial:3c-identity-remediacion-02` (`scope-review.cjs` y `admin.cjs` disponibles bajo el perfil administrativo `migrate`).
13. **Comprobación simétrica de política previa a ventana:** Si el propietario opta por la **Alternativa A** (identificación restringida con el overlay `compose.commercial.identity-3c.review.yaml`), combinar explícitamente `$id3c` y `$rev3c` en `-ExtraComposeFiles` y comprobar que `VerifyClosed` informe paridad exacta `LUMAES_IDENTITY_REVIEW=candidate-3c` en `api` y `egress` (si opta por política clásica, omitir `$rev3c` y verificar ausencia en ambos).

## Fase B — Autorización expresa posterior para abrir ventana puntual (separada, NO habilitada aún)

14. **Solo con autorización expresa del propietario y levantado el `NO-GO COMERCIAL`:**
    - Ejecutar `OpenAuthWindow -WindowTtlSec 600 -ExtraComposeFiles @($id3c, $rev3c)` (el script exigirá paridad Compose + recreación + sonda mTLS viva `/__policy_status` antes de permitir tráfico).
    - Ejecutar un **único** intento de consentimiento sin reintentos.
    - Al concluir (éxito `held` restringido o rechazo), ejecutar `CloseAuthWindow -ExtraComposeFiles @($id3c, $rev3c)` verificando el informe de conciliación sin usar `EmergencyStop`, detener `EgressDown`, consultar si procede `node /workspace/commercial/scope-review.cjs --held` (o sin `--held` si fue rechazo) localmente sin exponer secretos, y tomar un respaldo actualizado antes de cualquier decisión posterior sobre `validateOAuthScopes` o capacidades operativas (`F10.2B.3B.4`/`F10.2B.4`).
