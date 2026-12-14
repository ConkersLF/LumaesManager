# Evidencia y fuentes de confianza

verifyEvidence obtiene proyecciones del mismo ámbito y paquete. La fuente inyectada de laboratorio aporta composición certificada, vendedor, ámbito, conversación, receptor ficticio, permiso, cupo, límite, fecha, clasificación verificada de mensajes y cobertura. Rechaza conjuntos distintos, fechas inválidas, identidad incorrecta y ausencia de verificación. Una versión más tardía de evidencia no puede retroceder el instante observado.

Para cada integrante se vuelve a consultar Market.order mediante el transporte controlado y se compara orderRevision, la misma función que utiliza F09. La lectura de mensajes reutiliza Market.conversation y readPages de F11.2. El cliente F08 fija mark_as_read=false. Se verifican pack, vendedor, avance de página, ids, sentidos y fechas. Una página vacía se bloquea y el fin de paginación no equivale a cobertura histórica. Se requieren también certificación independiente y consistencia de metadatos.

DecisionEvidence conserva metadatos saneados, versión y cobertura. Una declaración de datos recibidos exige correspondencia por línea, revisión y cantidad. Las respuestas dudosas pasan a revisión. No se ejecuta IA ni se guardan conversaciones completas. La huella de ruta vincula el destinatario, la conversación, cupo, prueba, composición y revisiones. La identidad de receptor no se obtiene del navegador.

El manifiesto completo y la confirmación de significado son capacidades del fixture. No se atribuyen a Mercado Libre. La futura conexión queda bloqueada hasta disponer de fuentes reales auditables para cada comprobación.
