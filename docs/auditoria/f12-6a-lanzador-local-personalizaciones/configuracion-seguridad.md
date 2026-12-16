# F12.6A · configuracion seguridad

APP_ENV=testing, ML_MODE=disabled y FRONTEND_TEST=private en web y API. Se mantienen market_disabled, commercial=false y automationAllowed=false. El gate SNAPSHOT y el vínculo de conexión y generación continúan en el montaje privado. La sonda f12-read.cjs exige sesión OWNER y verifica los indicadores de seguridad. Las consultas de contenido pueden producir auditoría de acceso. No se sustituyen las guardas SSR, la autorización transaccional ni el contrato BFF.

frontend-edge.cjs valida Host, Origin en POST y Sec-Fetch-Site. Reenvía el origen privado tras validar el externo. El proxy anterior omitía Content-Length y el BFF devolvía 413. Se conserva la longitud de los POST para que el BFF compruebe tamaño y bytes reales. Cookie específica __Host-f12local, Secure y HttpOnly. No se publica la API privada. El certificado de loopback dura dos días y se crea en memoria compartida. local-https.cjs valida IP, fecha y conexión con la CA exacta. La opción 10 usa un perfil separado de Edge con autorización limitada a la clave pública del certificado local. No se instala confianza global.

Mantener .local fuera de Git, imágenes, ZIP y capturas. La opción 14 resume servicio, fecha y categoría sin cuerpos. Los archivos privados y perfiles del navegador permanecen en el equipo. El acceso depende de los permisos locales de Windows y Docker. No compartir la carpeta del proyecto con usuarios no autorizados.

