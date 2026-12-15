# F12.5 · regresion custodia

F122 S y T y F123 R y S prueban acceso autorizado, recarga de archivos temporales, formato legado, dos versiones de contenido, material ausente y erróneo, autenticación fallida, truncamiento y huella alterada. El anillo usa AES-256-GCM y separa contenido, integridad y seudónimo. Se comparan los tres originales y se exige el mismo id al reingresar tras cambiar la clave activa.

El lector de F12.1 requiere legacy original para los sobres sin prefijo. UNAVAILABLE o DAMAGED impiden presentar contenido inventado. El acceso a mensajes queda auditado en PieceAudit. Las lecturas masivas omiten valores privados. La rotación de cifrado no reemplaza las claves de integridad e identidad.

Quedan fuera la instalación permanente, recuperación de una bóveda externa, custodia binaria y rotación independiente de los dominios de identidad. Respaldar fuera de Git cada versión, conservar acceso mínimo y ensayar restauración y revocación antes de retirar material. No hay forma de recuperar una clave perdida creando otra con igual nombre.

