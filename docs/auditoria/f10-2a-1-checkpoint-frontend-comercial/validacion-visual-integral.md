# Verificación visual integral

Chromium en la imagen del clon, datos sintéticos normales. La matriz cargó 11 vistas por tamaño y tema. Los temas se aplicaron con la preferencia local que usa la aplicación. Se comprobó el tema efectivo del documento en las páginas privadas. El login se comprobó por su formulario bajo ambas preferencias.

|Resolución|Claro|Oscuro|Exceso de ancho de documento|
|---|---:|---:|---:|
|1920 × 1080|11/11|11/11|0 px|
|1366 × 768|11/11|11/11|0 px|
|820 × 1024|11/11|11/11|0 px|
|390 × 844|11/11|11/11|0 px|
|320 × 640|11/11|11/11|0 px|

Vistas de Inicio, Pedidos y detalle en las dos fuentes, Productos, Laboratorio, conexión Mercado Libre v06, monitoreo v09 y login. Se comprobó HTTP 200, presencia del contenido esperado, ancho scrollWidth frente al viewport y foco al pulsar Tab. Las 50 respuestas administrativas observadas en la matriz devolvieron 200. Sin exceso horizontal global. El desplazamiento interno de una tabla no equivale a desbordamiento del documento.

En emulación táctil 390 × 844 se cambiaron pestañas y se abrió y cerró un detalle desde la bandeja. ArrowRight cambió a Laboratorio y Home volvió al contrato. Se conservaron los filtros tras recargar y regresar. El enlace para saltar al contenido aparece enfocado en capturas tomadas después de Tab. Las cinco muestras permiten comprobar jerarquía, textos, navegación y contraste aparente. No constituyen certificación WCAG, inspección de cada píxel ni prueba en hardware móvil real.

## Evidencias representativas

- [Inicio en escritorio](evidencia/1920-light.png)
- [Bandeja oscura](evidencia/1366-dark.png)
- [Reglas de producto](evidencia/820-dark.png)
- [Detalle en teléfono](evidencia/390-light.png)
- [Monitoreo compacto](evidencia/320-dark.png)

La aceptación visual del propietario corresponde al estado previo de su aplicación. La comprobación de navegación de este documento se realizó en la reconstrucción aislada.
