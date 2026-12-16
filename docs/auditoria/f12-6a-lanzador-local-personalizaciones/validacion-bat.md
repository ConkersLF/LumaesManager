# F12.6A · validacion bat

Se ejecutó el BAT desde Windows con su transición a PowerShell 7 y Docker Desktop Linux. Las ramas de inicio, actualización, comprobación y detención se probaron mediante --f12-start, --f12-update, --f12-check y --f12-stop. El menú recibió las opciones 10, 12 con cancelación, 13, 14 y 0. Se comprobó HTTPS, salida resumida de registros y apertura de un perfil de Edge. El mutex rechazó otro intento durante una actualización.

La primera instalación se completó por etapas tras resolver los fallos de siembra, permisos del verificador y agotamiento de subredes automáticas. El arranque posterior y actualización se probaron con la configuración ya inicializada. El respaldo privado de la actualización se creó sin sobrescribir otro archivo. La restauración afirmativa no se ejecutó sobre el entorno del propietario. El control de confirmación se canceló y se conservó la generación.

La salida real del menú se capturó como texto y se representó en PNG mediante Edge para excluir el resto del escritorio. El estado False que aparece en la cabecera corresponde a lumaui102, que ya tenía servicios detenidos. Usar la opción 13 para ver el estado independiente de F12.

![Menú del BAT](capturas/menu.png)

