# F12.2 · compatibilidad criptografica

Base64 sin prefijo identifica el formato legado. Conserva IV de 12 bytes, texto cifrado y etiqueta final de 16 bytes. Para AES-256-GCM se autentican tenant y external. La versión nueva añade el identificador y punto a los datos asociados y al inicio del sobre. La clave de seudónimo se separa de la huella HMAC-SHA256. Se sigue usando la unicidad tenant y external.

Para comparar con un original legado se reconstruye la huella histórica con legacy y los mismos datos estructurados. La rotación del cifrado nuevo no altera la huella. La ruta Buffer existe para los ensayos históricos. No utilizarla como escritor tras migrar a Ring.

UNAVAILABLE indica ausencia de material y DAMAGED indica fallo de autenticación o integridad. Un mensaje cifrado con una clave efímera ya perdida no se recupera. Se preservan las filas y las evidencias discrepantes.


Si al reingresar un aviso no se puede calcular la huella anterior, se audita KEY_UNAVAILABLE y se retiene la observación cifrada para revisión manual. La identidad canónica no se sustituye. Una contradicción pendiente bloquea nuevas consultas de esa identidad y no se levanta por fecha ni por una reentrega.
