# F10.2B.2B.1 · Compatibilidad con Windows

Se ejecutó powershell.exe 5.1.26100.10248 con -NoProfile y -ExecutionPolicy Bypass. El ensayo con Compose reprodujo el error anterior con código 1. La comprobación nueva terminó con 0 desde la raíz habitual y desde una ruta de ensayo que contenía espacios. Un nombre de proyecto de solo espacios se rechazó. El lector rechazó un archivo vacío. Se conservaron argumentos separados para cada opción Docker, sin interpolar comandos Linux.

El verificador no requiere Python, actualización a PowerShell 7, instalación de stat ni acceso interactivo a WSL. Se ejecutó contra contenedores Linux de Docker Desktop. No se certificaron otras versiones de Windows o motores remotos. Se requiere el mismo contexto Docker local del propietario y la imagen comercial previamente construida.
