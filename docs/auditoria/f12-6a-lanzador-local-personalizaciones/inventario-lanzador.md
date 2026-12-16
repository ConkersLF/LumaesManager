# F12.6A · inventario lanzador

El BAT scripts/actualizar-lumaes.bat cambia a la raíz y llama a scripts/lumaes-local.ps1. Windows PowerShell localiza PowerShell 7. Se requiere Docker Desktop en modo Linux, Compose compatible con !override, Node.js y Edge. Se conserva lumaui102 en 3447 y lumareg102 para regresión. Las opciones 1–8 conservan iniciar, actualizar y abrir, abrir, cambiar perfil normal/vacío/excepciones, consultar estado, revisar registros, validar y detener el entorno anterior.

Se añaden 9–16 para lumaf12local y argumentos --f12-start, --f12-check, --f12-update y --f12-stop. Salir con 0 deja los servicios como están. La opción 7 sigue siendo la validación de lumareg102. La 15 comprueba el entorno interactivo, las migraciones, la custodia, la cuenta y el acceso HTTPS.

Se revisaron las guías locales, el historial y transferencias, los informes de F12.5 y F12.6, así como las entregas v15–18. El HEAD efectivo al comenzar era cc8b1a7 de consolidación de F12.6 y v15, posterior a d3c18bd. Se conservaron las ediciones y archivos locales de las interfaces. No se efectuaron operaciones de registro en Git.

