> Actualización del 21 de diciembre. Guía histórica bloqueada. Para la versión de imagen, cierre y detención prevalece la [guía corregida](../correccion-cierre-transaccional/guia-operativa-corregida.md). Ningún error permite continuar.

# Guía definitiva futura · F10.2B.3B.4 — Tercer intento controlado de autorización OAuth real (NO EJECUTADA, Sección 28)

> [!CAUTION]
> Procedimiento estrictamente documental y futuro. **No ejecutar ahora.** Requiere desbloquear primero todas las compuertas previas (custodia externa `H-07`, recuperación completa de `lumaescommercial`, instalación y verificación privada de `Client Secret`, `AddEgress`, corrección del hallazgo residual de `CloseAuthWindow`/`EgressDown` descrito en `conciliacion-consumo-api.md`, respaldo previo verificado y levantamiento expreso del `NO-GO COMERCIAL`).

## 1. Prerrequisitos verificables obligatorios

1. **Imagen verificada:** `lumaescommercial:3c-identity-remediacion-02` (`sha256:78ed5010...`) o revisión parcheada acreditada tras corregir el cierre de `CloseAuthWindow` con `inFlightExchanging > 0` (`Sección 9`).
2. **Checkpoint reproducible:** Commit y etiqueta local en `D:\Desarrollo\LumaesManager` aprobados por el propietario sin `.local/` ni secretos (con estrategia definida para conservar los arneses de prueba si se requieren en Git).
3. **Custodia externa (`H-07`) confirmada:** Copias cifradas externas separadas para `.box` (`D:\RespaldosLumaes\`) y material privado (`C:\Users\Conkers\.lumaes-custodia\`).
4. **Identidad y secretos confirmados:** `Seller ID` validado localmente contra App ID `1932960715884204` (`https://api.lumaes.store/auth/mercadolibre/callback`); `Client Secret` instalado y aprobado con `VerifyClientSecret`; `AddEgress` y `VerifyEgress` ejecutados sin ventanas activas.
5. **Política simétrica autorizada:** Decisión expresa del propietario de utilizar **Alternativa A** con overlays `@($id3c, $rev3c)` (`LUMAES_IDENTITY_REVIEW=candidate-3c` verificado por mTLS en `/__policy_status` aún bajo `PREPARACION`) y `EgressUp` activo y saludable.
6. **Respaldo previo reciente verificado (`Format 2`, `PREPARACION`)**.

## 2. Ejecución acotada `1+1` del tercer consentimiento (solo bajo autorización expresa de `F10.2B.3B.4`)

1. Abrir una única ventana acotada (`OpenAuthWindow -WindowTtlSec 600 -ExtraComposeFiles @($id3c, $rev3c)`), verificando paridad mTLS posrecreación. Presupuesto SQL máximo estricto: **`1` `POST /oauth/token` (`authorization_code`) + `1` `GET /users/me`**.
2. Consentimiento humano único del propietario autenticado en `manager.lumaes.store` (Cloudflare Access + `OWNER` + PKCE `S256` + confirmación explícita). Prohibido reintentar si falla o rechaza.
3. Resultado esperado y custodia restringida:
   - Si identifica al vendedor y pasa `identityScope`: guarda custodia cifrada `held` con `scope = 'IDENTITY_VALIDATED_SCOPE_REVIEW_REQUIRED'` y `capabilities = []` (`market_disabled` y agentes `F13` permanecen desactivados).
   - Si Mercado Libre devuelve permisos fuera de gramática, duplicados o divergentes: falla cerrado en `rejected` (con inventario `scope` cifrado) o `uncertain` si hubo falla de red/5xx.
4. Diagnóstico privado post-intento (cuando `PREPARACION` ya esté restaurada):
   - Si quedó `held` restringido: inspeccionar localmente vía CLI `node /workspace/commercial/scope-review.cjs --held` (sin exponer tokens ni HTTP).
   - Si quedó `rejected`: inspeccionar localmente vía CLI `node /workspace/commercial/scope-review.cjs` (recupera `summary()`, `names` y `variants` durante `7` días).
   - Si quedó `uncertain` o hubo expiración externa sin custodia: **detener**, inspeccionar `api_audit`, `flows` y `journal` en solo lectura sin reintentos ni `EmergencyStop` salvo fuga/incidente grave.
5. Cierre conciliado y detención de Egress:
   - Cerrar admisión con CloseAuthWindow. Ante error o estado pendiente conservar los procesos y detener el procedimiento. Exigir CLOSED_AND_RECONCILED y código cero antes de considerar EgressDown.
   - Verificar `VerifyClosed` en `PREPARACION`, detener `egress` con `EgressDown` conservando `egresskey`, y exportar respaldo comercial posterior verificado con `commercial-backup.ps1` (`-Action Backup` + `Verify`), seguido de resguardo externo.
