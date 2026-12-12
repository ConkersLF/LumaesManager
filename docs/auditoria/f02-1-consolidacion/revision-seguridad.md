# Seguridad del checkpoint · revisión local

**Resultado:** no se identificaron credenciales reales, material privado de certificados, datos identificables de compradores reales ni bases o respaldos en la selección propuesta. Es una inspección del árbol actual, no una certificación del historial completo.

## Evidencias y decisiones

| Control | Resultado |
|---|---|
| Git | 90 rutas ya registradas. Sin bajas ni cambios preparados. No hay entradas de submódulos o enlaces simbólicos en el índice inspeccionado. Se usó GIT_OPTIONAL_LOCKS=0 y se controló la huella del índice |
| Alcance inicial | 261 rutas entre registradas y no ignoradas. Se inspeccionaron 175 archivos de texto y 79 PNG. Los siete ZIP se analizaron como contenedores por huellas y se excluyeron |
| Configuración | Solo .env.example en la selección. Sus cuatro campos de contraseña están vacíos. Las dos configuraciones reales permanecen ignoradas. Se compararon en memoria valores locales no vacíos de claves y contraseñas de más de cinco caracteres con el texto del árbol, sin imprimirlos ni encontrar coincidencias |
| Credenciales | Búsqueda de asignaciones, secretos de cliente, tokens de acceso y renovación, cabeceras de autorización, formatos comunes de proveedores, URI con usuario y contraseña, bloques de clave/certificado y cadenas largas. Sin hallazgo confirmado de secreto operativo |
| Alertas de texto | Compose interpola variables, init.sql usa referencias de psql y config lee el entorno. lab-client.test.ts usa datos ficticios y lab.mjs simula autenticación. Otros patrones corresponden a claves de dependencias, nombres de índices, rutas, UUID de seed, hashes e integridad de paquetes |
| Datos de personas | Patrones de correo, teléfono, identificadores numéricos, domicilios y rutas de usuario. Los datos de demostración, conversaciones y ejemplos son material de simulación según sus fuentes. No copiar datos del entorno habitual |
| Imágenes | Inspección de bloques de los 79 PNG sin bloques tEXt, iTXt, zTXt o eXIf ni datos posteriores a IEND. OCR local de Windows en los 79. Once alertas por secuencias numéricas o arrobas. Diez están en capturas excluidas. No se reconocieron correos completos en las alertas. La referencia v03 contiene dos identificadores que coinciden con su HTML de ejemplo |
| Archivos de datos | El SQL seleccionado corresponde a inicialización, migraciones y comprobación de huellas. No se incluye ningún respaldo, base binaria o directorio de datos. Se conservan fixtures, guías y escenarios locales |

## Límites y control previo al registro

El análisis es heurístico. OCR puede omitir contenido y los patrones no detectan todos los formatos ni secretos fragmentados. No se revisaron historiales remotos, datos ignorados como material a publicar ni el contenido íntegro de los cuatro README históricos reservados. Los HTML son referencias, no se ejecutaron. No se transmitieron archivos a servicios externos.

Antes de preparar el índice repetir la inspección sobre la lista aprobada y revisar visualmente referencias y guías. Antes del commit revisar el contenido preparado, con especial atención a archivos añadidos, configuraciones, URLs, binarios y datos de ejemplo. Ante cualquier duda retirar la ruta de la propuesta hasta aclararla, sin copiar valores a tickets ni informes. Si aparece una credencial válida previamente expuesta, gestionar su rotación por separado.
