# Seguridad final · F02.2

## Alcance y controles

Se volvió a examinar la selección local de 190 rutas. Antes de cambiar las exclusiones se compararon los 185 archivos con huella registrada y los cinco documentos de consolidación contra las entradas del ZIP F02.1 previamente identificado. Ninguna discrepancia. Se comprobó la plantilla sin valores de contraseña y se contrastaron en memoria las cadenas sensibles no vacías de los ambientes locales con los textos. No se copiaron esos ambientes al clon.

Se analizaron patrones de claves privadas, certificados, contraseñas, URI con credenciales, secretos de cliente, tokens, autorización, cadenas largas, contactos y datos personales. La revisión de 179 textos detectó coincidencias en nueve archivos por patrones de autorización, cuatro por indicadores personales y 43 por cadenas largas, con categorías superpuestas. Las coincidencias correspondieron a interpolaciones y nombres de variables, campos vacíos, dobles de prueba, ejemplos, palabras de documentación, identificadores, rutas e integridad de dependencias. No se confirmó material privado, credenciales reales, respaldos, bases ni información de compradores reales. No se enviaron archivos a un servicio de análisis.

Se inspeccionó visualmente una lámina local con las cinco referencias de interfaz y seis guías de productos. Muestran vistas de demostración y ejemplos de grabado. La revisión complementa el OCR de F02.1 sobre los mismos PNG. Se verificó la coincidencia de los blobs preparados contra el contenido examinado, admitiendo solo normalización CRLF/LF en texto. El análisis heurístico y visual no garantiza detectar secretos arbitrarios ni cubre todo el historial Git.

## Exclusiones y construcción

Se sustituyó la excepción global de plantilla por la excepción raíz y se añadieron solo los patrones aprobados en el bloque de archivos-a-excluir.md. Se comprobaron .env y .env.testing, los ocho ZIP previos y las 68 capturas con git check-ignore. La plantilla, migraciones, guías y demás rutas aprobadas siguen disponibles. Comprobaciones genéricas de SQL, PNG, JSON y ZIP fuera de esos directorios tampoco quedaron ignoradas. El actualizador local se mantuvo fuera por selección explícita.

.dockerignore protege .git, ambientes en raíz, .local, backups, docs, dependencias, dist, .next, registros y algunas claves. No replica todas las exclusiones nuevas de Git. En particular, podrían entrar configuraciones privadas como .npmrc, archivos de entorno con prefijo, bases locales o almacenes de claves si se construye desde un árbol con residuos. No se modificó. El build del checkpoint empleó un clon limpio, sin esos archivos, con credenciales efímeras de ejecución fuera del contexto y override externo.

El uso de red durante la construcción se limitó al proceso de instalación y obtención de dependencias de la imagen. Las pruebas emplearon una red interna. No se usaron servicios de Mercado Libre ni se publicó el repositorio.
