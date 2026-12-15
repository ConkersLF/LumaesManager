# F12.6 · contrato aprobacion preparacion

Validar workMessages y assessmentPreview. Toda REVIEW requiere notice accesible de la venta. UNCHANGED confirma que no cambia las instrucciones. INCORPORATED exige que la revisión vigente mencione el aviso. PARTIAL identifica incorporación incompleta, CORRECTION pide corregir, AMBIGUOUS señala incertidumbre e INTERVENTION exige intervención humana. Estas cuatro conservan SOURCE_REVIEW. Cambiar revisiones invalida la vinculación de revisiones de mensajes. Ninguna resolución modifica BuyerReply o habilita contacto.

assessmentSave usa expected igual a fingerprint de assessmentPreview. Volver a workStatus y usar su huella y versión para cada workApply. APPROVE requiere CHECKED y human=true, evaluación vigente SUFFICIENT, pago válido y unidades elegibles. Si hubo liberación, exigir restart=true. REJECT o CORRECT requieren motivo de problema y fields con 1–8 claves de PieceFields. Si se delimita una línea incluir también ranges y count. Para aprobar de nuevo debe cambiar la revisión correspondiente. RELEASE exige aprobación vigente sin liberación posterior a esa decisión. PREPARE mueve únicamente PENDING a PREPARED.

Motivos de problema admitidos por rechazo, corrección, incidente, fallo y suspensión según acción: WRONG_TEXT, DAMAGED, INCOMPLETE, LAYOUT, DESIGN, DEFECT, PREPARATION, LOST, DATE, QUANTITY, AMBIGUOUS. Las demás transiciones ordinarias usan CHECKED. REVIEW utiliza las seis resoluciones anteriores. Ver idempotencia-conflictos.md para recibos.

