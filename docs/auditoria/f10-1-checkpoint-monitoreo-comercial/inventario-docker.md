# Capacidad y aislamiento Docker

Antes de F10.1 se observaron 30 proyectos Compose, 166 contenedores (17 activos y 149 detenidos), 35 redes y 56 volúmenes locales. Espacio disponible en bytes de 319415549952 en C y 960224440320 en D.

|Clase|Total|Activos|Tamaño|Recuperable estimado|
|---|---:|---:|---:|---:|
|Imágenes (52 referencias)|46|27|25.51 GB|5.346 GB|
|Contenedores|166|17|180.1 MB|3.564 MB|
|Volúmenes|56|50|1.724 GB|0|
|Caché|462|0|41.01 GB|16.51 GB|

Se contrastaron subredes existentes y rutas del host antes de reservar rangos explícitos. La falta de rangos automáticos previa no se considera resuelta. Proyectos nuevos con redes internas privadas, sin publicación de puertos, volúmenes independientes y sin reutilización de proyectos históricos.

|Proyecto|Red /24|Función|
|---|---|---|
|lumaf101a|10.247.111.0|Pruebas generales, navegador, fallos y origen de restauración|
|lumaf101b|10.247.112.0|Operación continua sin interrupciones inducidas|
|lumaf101c|10.247.113.0|Actualización y regresión BullMQ|
|lumaf101d|10.247.114.0|Destino de restauración y cuarentena|

## Candidatos para revisión posterior

Proyectos de ensayo detenidos identificados antes de crear recursos. Lista de revisión, sin autorización de borrado.

- lumaf041x, lumaf041y, lumaf05z, lumaf061s, lumaf06u
- lumaf07d, lumaf07e, lumaf07z
- lumaf081a, lumaf081b, lumaf08h, lumaf08j, lumaf08k, lumaf08m, lumaf08n, lumaf08r
- lumaf09a, lumaf09b, lumaf09c, lumaf09d, lumaf10a, lumaf10b, lumaf10c

Reinventariar por etiqueta de proyecto e ID, confirmar propietario y caducidad, consumidores de redes, dependencias de imágenes, montajes y evidencia necesaria. Preservar respaldos autorizados y recursos compartidos. Solicitar autorización separada indicando cada destino y ahorro estimado. Priorizar redes inactivas para recuperar rangos y caché no compartida para recuperar espacio. Sin limpieza automática, prune ni alteración histórica.

Tras verificar las etiquetas y redes se detuvieron los cuatro proyectos F10.1 sin retirar sus volúmenes ni redes.
