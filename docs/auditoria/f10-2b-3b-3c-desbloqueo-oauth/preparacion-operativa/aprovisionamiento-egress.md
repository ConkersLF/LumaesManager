# Aprovisionamiento de Egress y verificación en estado cerrado — NO EJECUTADO (Secciones 18 y 20)

## 1. Estado observado

- `docker volume inspect lumaescommercial_egresskey` confirmó: **`no such volume`**.
- `egress` no ha sido aprovisionado todavía y no se creó ningún volumen durante esta inspección.

## 2. Procedimiento preparado (solo tras recuperación de PostgreSQL, `H-07` y autorización)

```powershell
$id3c = 'D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml'

.\scripts\commercial-provision.ps1 `
  -Action AddEgress `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)

.\scripts\commercial-provision.ps1 `
  -Action VerifyEgress `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

Posteriormente, para comprobar `egress` activo pero cerrado en `ML_MODE=PREPARACION` (Sección 20, sin abrir ventana OAuth ni enviar peticiones externas):

```powershell
.\scripts\commercial-control.ps1 `
  -Action EgressUp `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

Con `api` y `egress` arriba en `PREPARACION`:
- Verificar mTLS local e identidad de política mediante `server.cjs:probeEgressPolicy` (`GET /__policy_status`, sin contacto externo).
- Confirmar en PostgreSQL existencia de `auth_windows`, rol `egress_mediator`, función `consume_egress_call`, `api_audit` y cero filas activas en `auth_windows`.
- Ejecutar `EgressDown` antes de cerrar la preparación (Sección 22).
