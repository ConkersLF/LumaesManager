# F13.2 · recibos recuperacion

SalesReceipt conserva solicitud, huella de contenido, concesión, versión, instancia, fase, obligación, reserva, hora y resultado. Los recibos de reserva y de consumo tienen significado distinto. Un comando compatible con la misma solicitud consulta primero su resultado, incluso si se vuelve a firmar con un vencimiento actualizado. La huella excluye únicamente el plazo de la firma. Un cambio de parámetros produce COLLISION. El orden de serialización del cliente es estable.

La resolución de identidad y vigencia precede a la consulta del recibo. Un recibo histórico no otorga nuevas facultades. Si la concesión fue revocada, el ejecutor no puede recuperarlo bajo otra identidad. Se conserva la evidencia SQL para revisión. El ensayo descartó el resultado útil del primer commit y comprobó replay con una firma nueva y rechazo ante otra instancia. La pérdida de respuesta se simuló en el cliente.

