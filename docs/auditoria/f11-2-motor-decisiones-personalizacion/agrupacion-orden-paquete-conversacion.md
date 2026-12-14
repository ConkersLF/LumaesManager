# Orden, paquete y conversación

El grupo usa pack seguido del identificador cuando existe paquete. Sin paquete se conserva una identidad de orden independiente. No se usa el número de orden como número de paquete. Tampoco se presupone que el número de paquete sea la identidad de la conversación.

Se exige coincidencia de los siguientes conjuntos sin importar el orden de presentación.

- Órdenes de CatalogEvaluation.
- Proyecciones de SalesOrder del mismo ámbito y paquete.
- Composición íntegra indicada por DecisionEvidence, con su indicador de cobertura y paquete coincidente.

La tercera fuente es un contrato sintético independiente, alimentado sólo en pruebas. Varias órdenes locales por sí solas no prueban completitud. La [documentación de packs](https://developers.mercadolibre.com.mx/es_mx/gestion-packs) orienta el futuro contraste con el canal. No se implementó un conector real. La lectura de relaciones de envío tampoco prueba por sí sola la composición íntegra del paquete.

Se requiere además conversación verificada por separado. La identidad de canal del destinatario no se deduce de un comprador ni de la orden. Dos grupos incompatibles que apuntan al mismo hilo se remiten a revisión. Se invalidan borradores al cambiar el grupo o la evidencia. Un paquete incompleto queda en espera.
