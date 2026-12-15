# F12.6 · indicadores globales

indicators se reduce antes del corte de página. categories divide pedidos por categoría principal. WAITING y READY distinguen pendientes de instrucciones y de aprobación. approvedOrders incluye aprobaciones todavía válidas con liberación. releasedOrders incluye trabajos vigentes terminados. inProduction cuenta órdenes con unidades efectivas PREPARED, IN_PROGRESS o ENGRAVED. withIncident cuenta incidencias físicas abiertas, incluso suspendidas. reviewOrders reúne revisión principal, suspensión o mensaje pendiente. incompleteOrders cuenta déficit conocido de piezas completas. withPendingMessage se basa en evidencia y revisión, nunca en el estado leído del proveedor.

eligible y assigned excluyen estándar. complete mide suficiencia registrada. released cuenta unidades autorizadas, verified las verificadas vigentes, pending las elegibles menos verificadas vigentes, incidents las incidencias abiertas de la última liberación. Un reemplazo no incrementa eligible. Si una fila tiene magnitud desconocida, el total de esa magnitud es null. Sin filas los acumuladores valen 0. Los porcentajes sin denominador son null. No sumar contadores solapados.

