# Instrucciones para visualizar el monitor localmente

El monitor administrativo de F13.7.1A no se despliega sobre `lumaescommercial`. Para inspeccionarlo en tu navegador local sobre el entorno privado existente `lumaui102` (manteniendo `ML_MODE=disabled`, datos sintéticos en `lumaes_test` y cero llamadas a Mercado Libre), ejecuta en **Windows PowerShell 5.1** desde `D:\Desarrollo\LumaesManager`:

## 1. Aplicar la extensión SQL aditiva en `lumaui102`

Con `lumaui102-postgres-1` iniciado (actualmente en ejecución y saludable), crea la tabla `public."ApiUsageAudit"` y el rol `lumaes_audit_ro`:

```powershell
Set-Location D:\Desarrollo\LumaesManager

.\scripts\f1371a-extension.ps1 -ProjectName lumaui102 -Database lumaes_test
```

Resultado esperado:

```text
F1371A_EXTENSION_OK project=lumaui102 db=lumaes_test privileges=t,f,f,f,f,f
```

## 2. Recompilar la imagen de UI privada y recrear los servicios de `lumaui102`

```powershell
.\scripts\frontend-testing.ps1 -Action compile
.\scripts\frontend-testing.ps1 -Action services
.\scripts\frontend-testing.ps1 -Action seed -Data normal
```

> [!NOTE]
> `-Action seed -Data normal` regenera los datos sintéticos de laboratorio (incluyendo los 22 eventos de `public."ApiUsageAudit"`) y puede rotar las credenciales ficticias locales en `.local\lumaui102\admin.private.json`. Si tu sesión TLS local (`lumaui102-edge`) ya estaba abierta de una compilación previa, ciérrala antes o renuévala en el paso 3.

## 3. Abrir el acceso HTTPS local en Chrome aislado

```powershell
.\scripts\frontend-testing.ps1 -Action closeedge
.\scripts\frontend-testing.ps1 -Action edge
.\scripts\frontend-testing.ps1 -Action browser
```

1. En el navegador que se abre sobre `https://127.0.0.1:3447/login`, inicia sesión con las credenciales de prueba guardadas localmente en `.local\lumaui102\admin.private.json`.
2. En el menú lateral elige **Integración Mercado Libre** y haz clic en la pestaña **Consumo API** (o navega directamente a `https://127.0.0.1:3447/integracion/mercadolibre?vista=consumo`).
3. Para probar el estado vacío sin eventos puedes ejecutar posteriormente:

```powershell
.\scripts\frontend-testing.ps1 -Action seed -Data empty
```

Y regresar a datos representativos con:

```powershell
.\scripts\frontend-testing.ps1 -Action seed -Data normal
```

## 4. Detener el borde TLS cuando termines (opcional)

```powershell
.\scripts\frontend-testing.ps1 -Action closeedge
```
