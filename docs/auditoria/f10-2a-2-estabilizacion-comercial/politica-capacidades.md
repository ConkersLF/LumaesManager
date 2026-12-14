# Permisos independientes

Interlock exige aprobación, época vigente, negocio, aplicación, vendedor, MLM, proveedor y ámbito coincidentes, generación y permiso además de la lista explícita. En esta fase sólo acepta contrato privado. Se reforzó identity antes del intercambio y orders antes de reservar. La autorización inicial admite sólo oauth e identity, cada una por separado. No se expone activación en el navegador.

| Operación | Capacidad explícita | Permiso mínimo local |
|---|---|---|
| Iniciar | oauth | identity |
| Identificar | identity | identity |
| Ventas | orders | orders |
| Publicaciones | items | items |
| Envíos | shipments | shipments |
| Conversaciones sin marcar | messages | messages |
| Renovar | renew | identity |
| Notificar | receive | orders |
| Despachar y consumir | dispatch y consume por separado | orders |
| Sincronizar | sync | orders |
| Conciliar | reconcile | orders |
| Recuperar avisos | feeds | feeds |

No equiparar esta tabla con scopes reales. Verificar antes de escoger credenciales, reservar, enviar y confirmar efectos. Reemplazar la época al retirar permisos. Las regresiones de red, ventas y mercado ejercitan denegaciones y generación obsoleta. automationAllowed permanece falso. Envío, marcado, cambios de ventas, publicaciones, inventario, envíos y finanzas quedan fuera de lista. Falta el consentimiento comercial independiente y verificar permisos efectivos desde OAuth.
