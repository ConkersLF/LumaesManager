# F10.2B.3B.3A · Inventario de Lumaes Manager

Fuente primaria local — docs/auditoria/f10-2b-2-preparacion-infraestructura-comercial/permisos-funcionales.md, registro de lo comunicado por el propietario. Se contrastó con los informes de 3B.3. No se consultó el panel en vivo.

|Función|Nivel documentado|
|---|---|
|Usuarios|Lectura y escritura|
|Comunicaciones pre y posventa|Lectura y escritura|
|Venta y envío de productos|Lectura|
|Facturación de venta|Lectura|
|Publicación y sincronización, publicidad, métricas y promociones|Sin acceso|
|Acceso sin conexión|Reportado como requisito adicional. El inventario original no fija su representación granular ni prueba su concesión|

Las suscripciones orders_v2, messages y payments no conceden lectura de recursos, escritura ni acceso a Mercado Pago. Sin evidencia de habilitación para operaciones administrativas adicionales. Verificar el mapeo mediante evidencia privada del panel existente o confirmación técnica del proveedor, sin cambiar permisos ni solicitar aprobación nueva.
