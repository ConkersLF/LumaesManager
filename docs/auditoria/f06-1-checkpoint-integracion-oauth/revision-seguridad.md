# Inspección local

Se compararon las 259 rutas con la copia validada en F06 por SHA-256, incluidas las siete migraciones, el lockfile, el proveedor, renew y el puente web. Se revisaron tipos de archivos, patrones de credenciales y coincidencias con los valores privados locales disponibles y secretos de ensayo anteriores en memoria. No se enviaron archivos a analizadores externos. La inspección de binarios heredados se basó en huellas y revisión previa.

Las alertas revisadas correspondían a códigos sintéticos de pruebas OAuth, sustituciones psql en init.sql, concatenación de prefijos ficticios con aleatoriedad en el emisor, contraseñas de prueba de política y códigos de datos demo. El vector de RFC 7636 es público. Los nombres VAULT_KEYS, VAULT_MASTER y VAULT_PKCE representan variables en archivos de despliegue y documentación. No se detectaron valores de credenciales efectivas, material de claves, datos reales de compradores o configuraciones privadas en el candidato.

Se conservaron .gitignore y .dockerignore. Los ZIP de intercambio están excluidos por Git. Las capturas de auditoría que siguen sin seguimiento se excluyeron por selección literal. No se debe asumir que todas están ignoradas por Git. Docker excluye docs, capturas, ZIP y archivos de entorno. El clon no contiene configuraciones locales ni copias de volúmenes. Los archivos efímeros de configuración se generaron fuera del clon. No compartir el directorio de ensayo.

## Límite de la revisión

Esta inspección no garantiza la ausencia de formatos secretos desconocidos ni certifica la historia completa. La presencia de state en la URL de autorización en ejecución es una cuestión distinta de incluir valores de sesión en Git. La verificación del contrato se documenta por separado sin reproducir valores de protocolo.
