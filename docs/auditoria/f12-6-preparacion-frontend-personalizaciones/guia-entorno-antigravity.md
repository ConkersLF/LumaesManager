# F12.6 · guia entorno antigravity

Desde la raíz del proyecto con Docker Desktop en Linux y PowerShell 7. Usar un número libre de 131 a 239 distinto de las composiciones existentes. El ejemplo utiliza 132. Cada fase debe terminar correctamente. No ejecutar init otra vez en una composición existente.

```powershell
$blockId = 132
function Invoke-PiecesAudit([string]$phase) {
  pwsh -NoProfile -File scripts/audit-f12.ps1 $phase -SubnetId $blockId -Development
  if ($LASTEXITCODE) { throw $phase }
}
Invoke-PiecesAudit init
Invoke-PiecesAudit build
Invoke-PiecesAudit database
Invoke-PiecesAudit migrations
Invoke-PiecesAudit basefixture
Invoke-PiecesAudit services
Invoke-PiecesAudit f12
Invoke-PiecesAudit probe
Invoke-PiecesAudit restart
Invoke-PiecesAudit probe
Invoke-PiecesAudit stop
```

Para reproducir la auditoría de actualización omitir basefixture e insertar upgrade antes de migrations en una base nueva. Para regresión ejecutar seed, test, scenarios, bff y visual en ese orden antes de f12. empty y exceptions son opcionales y cambian generación. La sonda bff normal presupone historial inicial vacío. probe abre sesión privada, mide importación, registra evaluate y auditoría de acceso, sin guardar el plan. restart provoca indisponibilidad temporal de API y la levanta para verificar persistencia. Para reanudar tras stop usar database, services y probe. Si expira la generación preparar f12 explícitamente. Esperar la ventana de acceso si hay limitación de intentos.

El BAT y el menú habituales se conservan. La preparación F12 es exclusiva del arnés Audit privado. La web se consulta dentro de la red Docker en http://web:3000 mediante las sondas. No hay puerto del host ni pantalla v15–18. La cuenta sintética se monta localmente para la sonda. No copiar credenciales, claves ni archivos .local. El volumen engraving se genera una vez, con material aleatorio content-v1, integrity y alias. La API lo monta en sólo lectura. No usar datos del propietario.
