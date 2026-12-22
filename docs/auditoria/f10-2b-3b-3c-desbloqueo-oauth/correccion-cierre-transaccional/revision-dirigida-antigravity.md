# Revision dirigida antigravity

Revisión limitada al [delta](archivos-modificados.md). Usar la raíz del proyecto en PowerShell con Docker Desktop, imagen PostgreSQL local de lumaaudit155 y las dos imágenes de [referencia](imagen-candidata.md). El caso None reproduce una recreación insegura intencional exclusivamente en su proyecto aleatorio. Cada ejecución conserva almacenamiento sintético. No usar con otro proyecto ni sustituir sus parámetros internos.

~~~powershell
foreach ($case in 'None','Operators','api','egress','Stop','Expiry','Persistence') {
  powershell.exe -NoProfile -File .\scripts\run-close-3c.ps1 -Fault $case
  if ($LASTEXITCODE -ne 0) { throw $case }
}
~~~

Revisar claim en oauth.cjs, ventana y correlación en egress.cjs, reconciliation y drain-status en admin.cjs y despacho en server.cjs. Contrastar con guard_v3.sql y los permisos de oauth y egress_mediator. Verificar que el controlador sale con error antes de recrear o detener ante cualquier duda. Comprobar IDs en la variante larga, rechazo simultáneo de operadores, un canje y una identidad por ventana, STOP independiente y tres asociaciones tras la restauración. Revisar que ningún script use una superposición antigua en una transición y que no dependa de AllowLegacy2A. Emitir hallazgos y decisión independiente, sin recuperar producción.
