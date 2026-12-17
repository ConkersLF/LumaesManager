# F10.2B.2 · Inventario de dominios

Consultas locales Resolve-DnsName con -DnsOnly y HEAD de la raíz HTTPS, sin seguir redirecciones ni usar credenciales. La vista es la del resolutor del equipo en esta sesión.

|Host bajo lumaes.store|DNS observado|HTTPS y proxy|Decisión|
|---|---|---|---|
manager|NXDOMAIN|Sin conexión ni certificado comprobable|Panel privado con Access y MFA
api|NXDOMAIN|Sin conexión ni certificado comprobable|Solo dos rutas públicas futuras
demo|NXDOMAIN|Sin conexión ni certificado comprobable|Sitio estático separado
rem|2 A y 2 AAAA|302, servidor Cloudflare, TLS validado para el host y CN lumaes.store|Preservar íntegro

No se probó el destino del 302. La zona autoritativa, las reglas de proxy y posibles rutas privadas requieren inspección del propietario antes de crear registros. Un nombre registrado en DevCenter no acredita disponibilidad.

