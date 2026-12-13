# Recepción cerrada

Sales.receive es una operación interna de contrato, sin endpoint. Se requiere instancia Market en testing, modo deshabilitado y una conexión autorizada del servidor. La entrada no selecciona cuentas ni destinos. Se valida mediante el normalizador estricto de F08 por aplicación, vendedor, sitio informado, tópico e identificador extraído. Fecha sent y hora local de recepción se mantienen separadas. El UUID de fila sirve para correlación.

La identidad aportada no prueba origen. La confianza del ensayo procede de la composición privada y aislada. No exponer esta función por HTTP. F10 debe verificar el origen conforme a los controles documentados del proveedor y al proxy desplegado antes de admitir tráfico. Permanecen intactos el endpoint sintético F07 y /lab/events.
