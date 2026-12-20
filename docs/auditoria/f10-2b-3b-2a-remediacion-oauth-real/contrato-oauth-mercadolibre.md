# F10.2B.3B.2A · Contrato OAuth y Mercado Libre

Fuentes oficiales consultadas el 17/12/2026 mediante RFC Editor y resultados indexados del portal del proveedor. El acceso directo automatizado a las tres páginas de Mercado Libre no estuvo disponible. Se contrastaron los fragmentos oficiales disponibles, sin conectar con la API.

- [RFC 6749 §3.3](https://www.rfc-editor.org/rfc/rfc6749.html#section-3.3) define cadenas sensibles a mayúsculas, sin orden significativo, separadas por SP. Admite ASCII visible salvo comillas dobles y barra inversa. Una sintaxis válida no acredita permiso.
- [RFC 6749 §5.1](https://www.rfc-editor.org/rfc/rfc6749.html#section-5.1) permite omitir scope si coincide con el solicitado. Si difiere debe informarse. begin y prepare no fijan scope en la URL. No hay evidencia inmutable del conjunto solicitado para esta autorización. Omitido implica rechazo.
- [Autenticación y autorización](https://developers.mercadolibre.com.mx/en_us/authentication-and-authorization) documenta el canje y presenta una combinación de permisos. Un ejemplo no fija el orden de todas las respuestas.
- [Primeros pasos in-house](https://developers.mercadolibre.com.mx/primeros-pasos-in-house) distingue lectura, escritura y acceso sin conexión.
- [Permisos funcionales](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales) describe permisos por recurso y operaciones de la aplicación. No se acreditó una equivalencia general entre las etiquetas del panel y nuevos literales en el campo OAuth. No se incorporaron nombres por conjetura.

El permiso efectivamente recibido se valida por conjunto. La política interna del mediador y el presupuesto de PostgreSQL son controles independientes, incluso ante write o habilitación funcional externa.
