# Decision arquitectonica

Se mantiene el NO-GO anterior. La excepción local LUMAES_IDENTITY_REVIEW=candidate-3c debe coincidir en API y mediador. Sin ella opera validateOAuthScopes. La alternativa de aceptar toda cadena válida se descartó por ambigüedad de proveedor. Solo tras revisión independiente y autorización expresa podrá sustituirse el requisito de conocer cada permiso antes de identificar al vendedor.

Referencias de diseño: [RFC 6749 §§3.3 y 5.1](https://www.rfc-editor.org/rfc/rfc6749.html), [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html), [permisos funcionales](https://developers.mercadolibre.com.mx/es_mx/permisos-funcionales) y [autorización](https://developers.mercadolibre.com.mx/es_ar/como-empezar/autenticacion-y-autorizacion). Las cuatro rutas MX del encargo fallaron en apertura directa. La búsqueda recuperó documentación funcional y de autenticación. No se acreditó un catálogo literal específico.
