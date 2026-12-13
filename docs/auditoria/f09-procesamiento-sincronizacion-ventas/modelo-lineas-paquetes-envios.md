# Identidad y cardinalidad

Cada línea tiene UUID y cantidad entera decimal de hasta 30 dígitos. Se conservan publicación, variante, SKU, precio, moneda y regla aplicable. El contrato F08 no proporciona un ID estable de línea, título ni catálogo completo de atributos. No se inventan ni se almacenan textos de comprador.

La huella de publicación, variante y SKU permite mantener el UUID al reordenar líneas o modificar cantidades. Si la combinación se repite, se distingue por revisión e índice y se indica revisión manual. Las líneas que desaparecen se desactivan. No se trasladan instrucciones ni se crean piezas.

Paquete y envío son referencias opcionales sin unicidad por orden global. Varias órdenes pueden compartirlos. Un cambio logístico se consulta por envío con validación del remitente y se conserva en SalesShipment. Una referencia sin detalle no crea una entidad ficticia. Si desaparece una referencia conocida se conserva y se marca para conciliación. El paquete puede orientar una futura búsqueda de conversación. No se presupone conversación única ni se crea un hilo sin información.
