# F12.2 · importacion instrucciones

Enviar piecePreview con sale, line, evaluation, expected, reason, plan, list y column explícita name o text. Un plan vacío importa desde el ordinal 1. Se normalizan CRLF y CR. La numeración opcional exige la secuencia 1. hasta N. Las filas vacías y numeraciones mezcladas fallan. Una coma forma parte del valor. No se cambia la ortografía ni se deduce el significado. El operador debe usar common para una frase única compartida.

Se devuelve plan, duplicates con ordinales repetidos, assigned, pending y confirm. Confirmar reenviando exactamente el cuerpo con op pieceSave y confirm. La huella vincula al actor, el ámbito, la línea, evaluación, versión y el contenido interpretado. La vista previa solo genera auditoría. Un segundo envío con la misma versión esperada recibe 409. Límite de 500 filas sujeto a 4096 bytes para el cuerpo completo, incluida la confirmación. No hay carga fragmentada.

