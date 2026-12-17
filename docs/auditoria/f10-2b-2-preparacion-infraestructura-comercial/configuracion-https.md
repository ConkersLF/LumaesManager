# F10.2B.2 · Preparación HTTPS

Exigir TLS 1.2 o posterior en el borde y del conector al origen, certificado con SAN del nombre configurado, cadena confiable y renovación vigilada. Verificar SNI, vigencia y coincidencia del nombre. Prohibir noTLSVerify. Rechazar HTTP en callback y webhook sin redirigir cuerpos ni códigos. No almacenar query strings ni cookies en logs de borde, APM, proxy o aplicación.

En ensayo se generó una clave RSA efímera en tmpfs y un certificado de un día para loopback y api.lumaes.test. El cliente validó el certificado y envió HTTPS al propio contenedor. Un primer SAN insuficiente fue rechazado. No se instaló confianza global. Antes del alta repetir validación con los nombres públicos, comprobar respuestas sin caché, CSP, nosniff, Referrer-Policy no-referrer y HSTS por host una vez validado. No extender HSTS a rem.
