# Datos sintéticos persistidos

En la raíz ejecutar con PowerShell 7 y Docker Desktop, tras iniciar el proyecto descrito en la guía.

~~~powershell
./scripts/frontend-testing.ps1 seed -Data normal
./scripts/frontend-testing.ps1 check -Data normal
~~~

|Perfil|Resultado esperado|
|---|---|
|empty|Conexión ficticia y cero ventas. Dashboard con lastSync null|
|normal|54 órdenes, 18 pagadas, 18 pendientes y 18 canceladas. 144 unidades, 36 revisiones y una incompleta. 55 avisos DONE contando el envío|
|exceptions|Misma distribución más una obligación PENDING, otra FAILED y cursor incremental con error. Conserva gap de missed|

El generador utiliza la cuenta ficticia de la propia instalación, sesión F04, Market con transporte Controlled en memoria, autorización ficticia, Sales.contract, receive, reserve y consume. Los datos fluyen por el procesamiento existente. Se introduce una respuesta incompleta para provocar fallo de página. El aviso de ejemplo FAILED se fija explícitamente sobre un registro nuevo del ámbito generado, sin simular agotamiento real de reintentos.

SKU sintéticos BAMBU y ALUMINIO para lapiceros, DESTAPADOR para madera, USB, POSAVASOS y TERMO. Hay variantes, reglas ausentes o ambiguas, importes como texto, múltiples líneas y cantidades mayores que uno. Consultar 9007199254740993123 y 9007199254740993124 para paquete compartido y 9007199254740993125 para venta sin envío. No hay instrucciones privadas.

Se usa un bloqueo temporal en Redis. El perfil vigente válido se reutiliza. Un cambio de perfil o renovación del conjunto vencido crea otra generación y publica el nuevo par de identidad al terminar. Se preservan las generaciones anteriores y pueden consumir espacio. Identificadores administrativos, tiempos y UUID varían. Las fechas de observación reflejan la ejecución. Si se interrumpe la creación, repetir seed tras comprobar el estado y dejar vencer el bloqueo de cinco minutos si fuera necesario. No editar la base para reparar el perfil.

cut simula corte de lectura en este entorno y resume permite nuevamente la lectura de testing desde la consola local. Son controles externos del perfil, sin ruta de navegador. No modifican la autorización de F10. No se reusan datos históricos, las 98 obligaciones en cuarentena ni las ventas del Laboratorio.
