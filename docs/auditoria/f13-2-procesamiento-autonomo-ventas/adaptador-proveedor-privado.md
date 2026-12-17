# F13.2 · adaptador proveedor privado

Se reutilizan Market, Controlled, privateTLS y los esquemas de órdenes, envíos y paginación. El proveedor de laboratorio de scripts/f132-provider.cjs sirve datos deterministas por HTTPS local en 127.0.0.1:9443 dentro del espacio de red del mediador. El adaptador valida el certificado privado y el nombre provider.contract.test, limita cuerpos, controla la ruta y prohíbe destinos o redirecciones externos.

El fixture usa exclusivamente lecturas GET de órdenes, envíos y búsqueda. Cada línea conserva identificador textual, variante, SKU, cantidad, moneda y precio. El ingreso puede ensayar pago pendiente, cancelación, una versión anterior, retraso, indisponibilidad, resultado vacío o página parcial. El conjunto de búsqueda es deliberadamente artificial y no representa ventanas oficiales del proveedor.

No se habilitaron mensajes ni salida real. WireMock conserva su papel en la regresión histórica. Las lecturas de esta canalización se realizaron contra el proveedor HTTPS sintético del adaptador.

