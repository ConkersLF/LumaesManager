# Respaldo comercial previo a autorización — NO EJECUTADO (Sección 19)

## 1. Estado actual

**NO EJECUTADO** (producción detenida; `H-07` pendiente de confirmación). Los respaldos históricos en `D:\RespaldosLumaes\` (incluidos los snapshots del `17` y `20` de diciembre) permanecen intactos sin abrir ni sobrescribir.

## 2. Procedimiento exacto para ejecutar tras recuperar `lumaescommercial` con `$id3c`

Solo cuando el propietario haya autorizado recuperar `lumaescommercial`, verificado SQL, `VerifyClosed` y (si procede) `InstallClientSecret`/`AddEgress`:

```powershell
$id3c = 'D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml'
$ruta = 'D:\RespaldosLumaes\lumaescommercial-prep-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.box'
if (Test-Path -LiteralPath $ruta) { throw 'Destino ocupado' }

.\scripts\commercial-backup.ps1 `
  -Action Backup `
  -DestinationPath $ruta `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)

.\scripts\commercial-backup.ps1 `
  -Action Verify `
  -DestinationPath $ruta `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

El propietario gestionará la clave independiente (`43` caracteres `base64url`) en consola interactiva segura, conservándola separada de `$ruta` fuera del equipo. `commercial-backup.ps1` ejecutará `verify` automático antes de crear el archivo mediante `FileMode::CreateNew`, verificando `mode=PREPARACION` y ausencia de activación comercial. Nunca ejecutar `Rehydrate` sobre la instancia productiva viva sin autorización separada.
