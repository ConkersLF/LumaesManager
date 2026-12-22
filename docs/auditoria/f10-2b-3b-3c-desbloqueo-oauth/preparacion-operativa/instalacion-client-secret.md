# Instalación privada del `Client Secret` — NO EJECUTADA (Sección 17)

## 1. Estado actual

**NO EJECUTADA.** No se accedió a `lumaescommercial_apikey` ni a secretos de `C:\Users\Conkers\.lumaes-custodia\`. El estado histórico documentado previa detención es **`Client Secret` diferido**, lo cual deberá comprobarse primero tras recuperar PostgreSQL/servicios con `-Action VerifyClientSecret`.

## 2. Procedimiento privado exclusivo del propietario (solo si sigue diferido y tras autorización)

```powershell
$id3c = 'D:\Desarrollo\LumaesManager\infrastructure\docker\compose.commercial.identity-3c.yaml'

.\scripts\commercial-provision.ps1 `
  -Action VerifyClientSecret `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)

# Unicamente si VerifyClientSecret confirma ausencia (diferido) y sin sobrescribir si ya existe:
.\scripts\commercial-provision.ps1 `
  -Action InstallClientSecret `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)

.\scripts\commercial-provision.ps1 `
  -Action VerifyClientSecret `
  -ProjectName lumaescommercial `
  -ExtraComposeFiles @($id3c)
```

El agente no capturará ni leerá la entrada interactiva sin eco. La verificación local confirma únicamente formato y custodia cifrada; no implica aceptación de Mercado Libre.
