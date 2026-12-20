# F10.2B.2B.1 · Relación de cambios posteriores al checkpoint

|Ruta|Propósito|
|---|---|
scripts/commercial-provision.ps1|Acción VerifyProvision, selección de contexto y guardas de montajes, servicio y salida
infrastructure/commercial/verify-provision.cjs|Validación POSIX, lector autorizado, enlace de instalación, custodia y SQL de solo lectura
infrastructure/commercial/verify-provision.test.cjs|Sonda sintética restringida a tmpfs
CHANGELOG.md, docs/PROJECT_STATUS.md, docs/HANDOFF.md|Estado de la intervención, resultado y siguiente límite
docs/auditoria/f10-2b-2b-1-correccion-aprovisionamiento-windows/|15 informes saneados
docs/auditoria/intercambio/f10-2b-2b-1-correccion-aprovisionamiento-windows.zip|Copia verificada de los informes

Verificar con git status --short, git diff -- scripts/commercial-provision.ps1 y git diff --cached --quiet. Los archivos nuevos no figuran en git diff hasta su incorporación al índice. La carpeta checkpoint-f10-2b-prepublicacion-comercial era anterior. Sin cambios en los manifiestos, SQL, aprovisionador, interfaz, llavero ni scripts de respaldo y control.
