# Consolidación local F10.2A.1

Punto de partida c95fa3e0941f83831c81b635acf64246de0ddcac. Su hijo af03d919ebf2c024f822c6653e701b27ed6ac449 ya reúne los 98 cambios de código, referencias, auditorías y mantenimiento. Conservar ese historial. Esta revisión congela F10.2A, v07–v10 y lanzador. No habilita operaciones comerciales.

## Reproducción independiente

1. Usar git clone --no-hardlinks --no-checkout --no-tags desde el repositorio local hacia una carpeta nueva. Desvincular origin en la copia. Seleccionar el SHA del candidato en modo detached. Comparar árbol, git fsck y limpieza incluidos ignorados. Nunca copiar .local ni .env.
2. Inventariar proyectos, puertos, subredes Docker, rutas del host y espacio antes de crear recursos. El script scripts/frontend-testing.ps1 tiene nombres y bloques fijos para la instalación del propietario. En una auditoría concurrente usar una instancia externa del procedimiento en modo Regression con nombre y tercer octeto exclusivos. Sustituir solo esos dos literales y el directorio raíz de ejecución en memoria. No guardar modificaciones en el script. Verificar que cada recurso pertenece al proyecto nuevo, la red es interna y no se publican puertos.
3. Ejecutar init, build, start, test y scenarios con -Regression en esa instancia. El build instala dependencias congeladas, genera Prisma y compila. start despliega migraciones y el seed histórico de testing. Comprobar las diez entradas aplicadas. Ejecutar seed y check para normal, empty y exceptions por separado. No trasladar cuentas, sesiones o respaldos del equipo del propietario.
4. Probar corte y recuperación solo en la instalación efímera. Revisar SSR, API y navegador autenticado. Detener con stop -Regression y conservar el inventario para una decisión posterior. Nunca usar la entrada Edge o el puerto habitual desde el clon.

## Windows y mantenimiento

Para uso personal sigue vigente [la guía local](GUIA-ARRANQUE-LOCAL.md). La validación privada no certifica disponibilidad continua. El propietario comunicó aceptación visual de la aplicación. La revisión técnica se registra por separado.

Reutilizar lumaui102 para diseño y lumareg102 para regresiones ordinarias cuando estén disponibles. Crear otro proyecto únicamente ante una necesidad de aislamiento. Identificar recursos temporales por nombre y etiquetas, conservar evidencia y pedir autorización por recurso antes de retirarlo. No retirar recursos compartidos ni deducir su propiedad por antigüedad.

Backend en pausa. Se requiere autorización independiente para estabilización, vinculación o nuevas funciones.
