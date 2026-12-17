# F13.1 · candidatos limpieza docker

No se ejecutó limpieza. Tras revisar y archivar evidencias, considerar los contenedores detenidos de pruebas en 135 y 138, las capas de compilación no referenciadas y las imágenes específicas de regresión que puedan reconstruirse. Revisar dependencias por ID, etiquetas y montajes antes de solicitar autorización selectiva.

Excluir la instalación de prueba 136 y el entorno restaurado 137 mientras se necesiten para verificar recuperación, especialmente sus claves, el volumen de copia y los respaldos. Excluir todos los entornos del propietario y servicios de acceso remoto. No usar prune global. Conservar los volúmenes hasta autorización explícita.

