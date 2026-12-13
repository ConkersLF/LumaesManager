# Política operativa

Interlock exige requireTesting, simulación aislada sin lectura ni escritura remotas, ML_MODE=disabled, identidad de contrato, MLM, coincidencia de negocio, aplicación, vendedor, proveedor, ambiente, clase, conexión y generación donde hay fila. También requiere aprobación explícita, concesión de capacidad, permiso funcional local y vigencia del archivo de control. Los permisos se revisan además en Market con los scopes de la fila.

|Modo lógico|Comportamiento F10|
|---|---|
|disabled|Deniega|
|simulation|Solo contrato y concesiones explícitas|
|monitoring|Solo lecturas de contrato y tareas autorizadas, OAuth separado|
|automation|Deniega|

Capacidades de lectura identity, orders, items, shipments, messages y feeds. Otras capacidades independientes son oauth, renew, receive, dispatch, consume, sync y reconcile. send y write se rechazan incluso solicitadas. El alta inicial solo admite oauth e identity. Los servicios necesitan una concesión vinculada a la generación posterior. No se debe entregar la lista de concesiones desde el navegador.

La política de red se aplica al canal TLS. Las pruebas F08 y F09 puramente en memoria conservan sus guardas sin necesitar archivos externos. No sirven para autorizar tráfico.
