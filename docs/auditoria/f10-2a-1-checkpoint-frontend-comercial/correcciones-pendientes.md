# Hallazgos y prioridades

1. Alta para cobertura comercial. El cursor missed puede quedar completo con gap. La comparación del comienzo de la ventana con un límite móvil de 48 horas después de recibir la respuesta puede marcar un hueco. La prueba actual incluye deliberadamente una ventana superior al límite. Separar reloj de referencia, truncamiento real y conciliación. No ocultar el aviso.
2. Media para integraciones HTTP. Con sesión válida y Host localhost:3000 las rutas SSR compartidas ofrecen su vista histórica y el detalle comercial devuelve una pantalla de ámbito no autorizado con HTTP 200. El BFF devuelve 403. Diferenciar rutas compartidas de recursos exclusivos y decidir el código antes del streaming. No se observó exposición de datos comerciales.
3. Media para reproducibilidad concurrente. Los nombres y subredes del script son constantes. Un clon paralelo no debe apuntar a proyectos del propietario. Proponer parámetros limitados a nombres y subredes de auditoría con comprobaciones de propiedad y colisión. La separación externa de este checkpoint permitió reproducir sin tocar el lanzador.
4. Baja en pruebas. F04 puede devolver 429 cuando coinciden varios navegadores de ensayo. Respetar la caducidad del contador por cuenta, además del global. No anular la protección. Programar las series evitando repetir el login sin necesidad.
5. Baja para evidencia gráfica. La tipografía disponible en Chromium Linux puede variar frente a Windows. Verificar fuentes empaquetadas y conservar la distinción entre navegador de escritorio y emulación. Las capturas muestran el enlace de salto al enfocar por teclado.

No se corrigió lógica en esta fase. La matriz de bloqueos documenta por separado los requisitos productivos.
