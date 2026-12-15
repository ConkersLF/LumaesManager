# F12.5 · validacion lanzador

scripts/actualizar-lumaes.bat delega en scripts/lumaes-local.ps1. Se conservan ambos archivos respecto de F11.5. El lanzador selecciona PowerShell 7 y llama a la fase migrations antes de services. frontend-testing.ps1 ejecuta migrate deploy y migrate status sobre lumaes_test. No se encontró un límite fijo de 14 migraciones. El parámetro AuditBlock nuevo solo cambia el bloque cuando se usa Audit.

Se comprueba la cadena subyacente en el clon privado, sin ejecutar el BAT interactivo, abrir Edge ni regenerar perfiles de lumaui102 o lumareg102. La revisión estática y Chromium Linux no sustituyen una prueba Windows con Edge. Los marcadores de reutilización de datos anteriores no garantizan escenarios F12 completos en navegador.

