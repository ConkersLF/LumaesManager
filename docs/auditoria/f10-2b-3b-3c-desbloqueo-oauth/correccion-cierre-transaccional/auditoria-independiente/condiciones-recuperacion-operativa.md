# Condiciones para continuar con la recuperación operativa (`Sección 26`)

Se separan explícitamente las condiciones técnicas ya acreditadas en esta revisión de las decisiones administrativas del propietario y de las verificaciones operativas posteriores sobre la instalación comercial.

## A. Condiciones técnicas (todas acreditadas en laboratorio)

- [x] Corrección de `CloseAuthWindow` (espera acotada `10 s`, bloqueo `CLOSED_PENDING_RECONCILIATION` / `UNCERTAIN_REQUIRES_REVIEW` sin recrear contenedores, reconsulta `RECHECK_OK` omitiendo recreación si ya está en `PREPARACION`).
- [x] Corrección de `EgressDown` (`drain-status` pre-parada bloqueando `exchanging`, `uncertain`, `UNRESOLVED`, `STOP`, SQL caído y paridad incompatible sin tocar almacenamiento).
- [x] Conciliación durable por ventana y flujo (`oauth.cjs` CTE `'flow:'||state`, `admin.cjs` `LEFT JOIN`, `egress.cjs` prefijo `correlationId` `$6`, rechazo de `NULL`/mismatch antes de egresar).
- [x] Exclusión administrativa suficiente en host Windows (`Global\LumaesControl_<ProjectName>`, aislamiento entre proyectos y recuperación de `AbandonedMutexException`).
- [x] Protección transaccional ante `EmergencyStop` (`generation+1`, `stopped=true`, `DESHABILITADO`, bloqueo de custodia tardía tras `1+1`).
- [x] Imagen candidata `lumaescommercial:3c-close-01` (`sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde`) y `14/14` huellas verificadas.
- [x] Arneses reproducibles (`run-close-3c.ps1`, `lab-close-3c.cjs`, `lab-close-3c.yaml`, `verify-identity-3c.cjs`) + nueva suite auditada (`oauth-close-audit-3c.test.ts`).
- [x] Siete recorridos ejecutados satisfactoriamente (`7/7` `rc=0`) más `10` sondas PostgreSQL 18 real y `4` sondas PowerShell 5.1.
- [x] Ausencia de defectos técnicos bloqueantes para recuperación en `PREPARACION` (`HALLAZGO-CT-01`..`04` documentados sin romper fail-closed).

## B. Condiciones y autorizaciones del propietario (obligatorias antes de operar)

1. Confirmación expresa de **`H-07`** (resguardo externo separado de respaldos `.box` y llaves de recuperación; disponibilidad del `.box`/llave del `20-dic` suficiente si el `17-dic` careciera de llave).
2. Autorización explícita para crear un **checkpoint/commit local Git** conservando `49421b6` y los `11` checkpoints históricos.
3. Autorización explícita para iniciar la **recuperación controlada de contenedores de `lumaescommercial`** (arrancando primero `postgres` existente).
4. Autorización para desplegar la imagen **`lumaescommercial:3c-close-01`** mediante **`compose.commercial.close-3c.yaml`** (verificando digest `sha256:05f0b7...` y desbloqueo previo de `D:`).
5. Autorización para recuperar el túnel **Cloudflare Tunnel (`TunnelUp`)** tras comprobar `VerifyClosed`.
6. Decisión y autorización separada posterior sobre:
   - Instalación privada interactiva del **Client Secret**;
   - Aprovisionamiento de **Egress (`AddEgress`)**;
   - Confirmación expresa de **Alternativa A** y política `LUMAES_IDENTITY_REVIEW=candidate-3c` antes de un eventual futuro tercer consentimiento. *(Opcionalmente el propietario puede decidir corregir antes `HALLAZGO-CT-01`/`CT-02`/`CT-03` o operar conservando la conducta fail-closed y las instrucciones corregidas).*

## C. Condiciones operativas posteriores durante la futura recuperación controlada

1. Levantamiento aislado de **`postgres` existente** (`--no-recreate` / preservando `lumaescommercial_pgdata` y `lumaescommercial_pgkey`) con verificación de salud y WAL.
2. Inspección viva no destructiva del estado SQL (`installation`, `mode='PREPARACION'`, `generation`, `stopped=false`, `flows`, `auth_windows`, custodia, `api_audit`).
3. Recuperación de servicios con `compose.commercial.close-3c.yaml`, paridad homogénea de los `7` servicios en `lumaescommercial:3c-close-01` (`sha256:05f0b7...`) y `VerifyClosed` aprobando `0` puertos publicados.
4. Recuperación de `TunnelUp` y comprobación de panel administrativo en `PREPARACION` (`Conectar` deshabilitado).
5. En fase separada (solo si se autoriza `AddEgress` + `InstallClientSecret`): verificar `AddEgress`, ejecutar **respaldo comercial nuevo y verificado (`Backup` + `Verify`)**, confirmar estado cerrado sin ventanas activas ni operaciones pendientes (`CLOSED_AND_RECONCILED`), `EgressDown` dejando mediador detenido, y mantener **`NO-GO COMERCIAL`** hasta autorización específica de apertura OAuth.
