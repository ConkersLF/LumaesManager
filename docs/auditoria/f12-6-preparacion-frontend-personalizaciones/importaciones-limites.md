# F12.6 · importaciones limites

Sonda scripts/f12-bff.cjs, venta 86020 de 500 piezas. Se midió Buffer.byteLength(JSON.stringify(body)) en UTF-8 con nombres sintéticos Árbol seguidos de índice decimal desde cero y salto de línea. Incluye los identificadores, motivo y JSON.

|Nombres|Preview bytes|Save bytes con confirm|Resultado|
|---:|---:|---:|---|
|20|409|483|200 preview|
|50|739|813|200 preview|
|100|1289|1363|200 preview|
|500|6089|fuera de límite|413|

En las tres muestras aceptadas se alteró una letra tras previsualizar. Las tres confirmaciones modificadas dieron 409 y pieceList quedó vacío. La confirmación válida se prueba en el flujo de piezas. No extrapolar a otros nombres. Verificar ambos cuerpos con TextEncoder y el límite de 4096 bytes. El analizador admite hasta 500 filas que quepan, sin rebasar la cantidad. El formato es una línea por ordinal desde 1 o numeración continua «1. nombre». Evitar salto final y colisiones con units. Mostrar duplicates. Repetir list, column, plan original, reason, notices, evaluation y expected sin cambiar nada salvo op y añadir confirm. Una versión expandida puede no caber después para edición. Nunca truncar, dividir en varios guardados ni perder excepciones.

Propuesta futura pendiente de autorización para listas mayores. Crear un único contrato de importación con techo propio, límite por orden y expiración, borrador cifrado vinculado al actor y generación, previsualización y confirmación atómica por huella y versión. Mantener 4096 en las demás rutas. No está implementado.

