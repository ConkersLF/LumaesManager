# F12.1 · consulta conversaciones

Market.fixtureReplyPage reutiliza la operación tipada conversation, las comprobaciones de F08 y el transporte privado. Se exige GET, mark_as_read=false y tag=post_sale. No existe operación entrante de escritura. El manifiesto de prueba se resuelve fuera de HTTP. Se requiere coincidencia del identificador externo, origen comprador acreditado, destino vendedor, ruta, paquete, conversación y fecha válida.

El bucle solicita diez mensajes y acota el desplazamiento inicial a menos de 100, validando total, offset y carril. Una respuesta vacía, identidad extraña, fecha futura o página inconsistente no demuestra ausencia. Se reintenta o se retiene para revisión. Las pruebas usan Controlled con respuestas sintéticas, sin probar una sesión comercial. No se habilita lectura individual. Para una futura sincronización, cada identidad descubierta debe pasar por la misma ruta de verificación.
