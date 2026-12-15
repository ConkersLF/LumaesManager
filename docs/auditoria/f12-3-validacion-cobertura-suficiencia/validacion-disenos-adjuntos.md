# F12.3 · validacion disenos adjuntos

Se comprueba el vínculo PieceSource de la revisión y se reutiliza el acceso a la evidencia autenticada. El identificador se deriva de aviso e índice. F12.2 comprueba el tamaño de hasta 5 MiB, el tipo declarado y la extensión saneada. PNG y JPEG concordantes siguen UNVERIFIED. Una referencia bloqueada o ausente genera FILE_BLOCKED.

Toda referencia efectiva queda pendiente de inspección, incluso si existe otra alternativa textual. El criterio es conservador ante contenido adicional sin verificar. No existe lectura binaria, ejecución SVG, descarga ni comprobación de bytes. El caso I usa el origen PostgreSQL del caso M de F12.2. El caso J prueba el rechazo en el motor porque F12.2 ya impide guardar una referencia bloqueada.

