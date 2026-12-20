# F10.2B.3B.2A · Análisis del primer intento

Según incidencias, consentimiento, cierre y custodia de 3B.2, el propietario confirmó al vendedor y se completaron consentimiento, PKCE y retorno. En consulta local de solo lectura se confirmó una ventana consumed, token_calls=1, me_calls=0, exchange_scope_invalid, una fila rejected sin identidad ni custodia y dos eventos correlacionados del intento 1.

El mediador observó HTTP 200 en 445 ms. El coordinador observó el mismo resultado en 461 ms, incluyendo transporte interno. Los tiempos no se suman. Ningún GET de identidad registrado. El rechazo histórico agrupaba tipo, gramática y repetición. Ni el estado ni la duración permiten reconstruir el campo. La autorización externa podría seguir vigente.

Reproducción sintética — la cadena con espacios de borde, separadores repetidos y read duplicado falla la expresión anterior y habría producido scope_invalid. Se comprobó esa expresión en Vitest y se ensayó la variante con callback válido y proveedor HTTP 200 simulado. La nueva implementación la admite. No se atribuye esa cadena a la respuesta comercial.
