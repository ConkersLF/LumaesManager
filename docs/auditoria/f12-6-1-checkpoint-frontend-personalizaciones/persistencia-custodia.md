# F12.6.1 · persistencia custodia

Antes del flujo había 1 BuyerReply, 16 PieceRevision, 2 PieceRequirement, 16 PieceAssessment y 43 WorkEvent. Tras las operaciones quedaron 1, 17, 2, 17 y 57. Se conservaron después de detener, volver a iniciar y actualizar. Permanecieron iguales las huellas de binding, perfil, sello de custodia, configuración privada, cuenta, marcador f115 y gate.

Tras el reinicio se comparó la firma SHA-256 de la respuesta conjunta de estado, historial, pieza y unidades de 86001. Coincidió con la original y se confirmó el acceso cifrado por el BAT. No se reinició el motor compartido. Este resultado cubre el ciclo de servicios y actualización en el mismo host.

