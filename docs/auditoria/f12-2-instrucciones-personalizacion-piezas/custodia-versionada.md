# F12.2 · custodia versionada

El servidor obtiene loadRing() de custody.ts. Los archivos se montan solo lectura en /run/engraving fuera del repositorio. El rol engraving de provision en network.ts aplica la lectura acotada de F10.2A.2 con descriptor, sin enlaces finales, un único vínculo y sin permisos de grupo ni de otros. Usar padre de confianza, propietario del servicio y modo 0400. En testing generar por separado 32 bytes criptográficamente aleatorios para integrity, alias y content-v1. El archivo privado active contiene el nombre content-v1. legacy es opcional y exige el material original. El lector rechaza claves repetidas.

Para rotar, respaldar el conjunto bajo cifrado externo y acceso separado. Montar content-v2, verificar lectura de ambos y sustituir active atómicamente. Reabrir ReplyFlow con el anillo recargado. La API consulta por operación. Validar recuperación en un directorio aislado y comprobar lecturas y huellas antes de retirar material. Revocar desmontando la versión y cerrando los procesos que la retengan. Sin clave activa no guardar. Conservar integrity y alias estables. No hay recifrado automático ni respaldo en la aplicación.

El ensayo S genera archivos sintéticos privados y vuelve a cargar el anillo. No instala claves en el entorno habitual. La restauración desde una bóveda externa queda pendiente.


## Reproducción aislada

La prueba F122 S en apps/api/test/private-flow.test.ts es el ejemplo ejecutable. Crear un directorio privado con modo 0700 en un recurso temporal Linux, generar los cuatro archivos binarios con randomBytes(32) y creación exclusiva, escribir active y llamar a loadRing con ese directorio. Para introducir datos históricos, generar legacy antes del primer ensayo y conservar exactamente sus bytes en el montaje. Nunca sustituir una clave perdida por bytes nuevos bajo el mismo identificador.

En un ejercicio que deba sobrevivir al reinicio, conservar el directorio en almacenamiento privado cifrado ajeno a las imágenes y al árbol de trabajo. Montarlo en /run/engraving del servicio autorizado. Pasar el resultado de loadRing a ReplyFlow.open mediante el argumento de custodia. Abortarlo si el anillo no se pudo cargar. Para comprobar la recuperación, volver a abrir el proceso con los mismos archivos y consultar un aviso por versión. El ensayo de esta fase cubre recarga desde disco, sin destruir originales ni instalar custodia operativa.
