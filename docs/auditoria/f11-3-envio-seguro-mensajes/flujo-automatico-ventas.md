# Flujo automático de ensayo

Preparar un ámbito de contrato aislado, catálogo sintético, plantilla versionada y permiso fixture_engraving. Construir PrivateFlow con el adaptador de lectura controlado, autorización F10 y el instante de inicio aprobado. Crear queue y worker y llamar a automatic con la notificación de prueba. El caso A recorre el circuito hasta la respuesta del servidor privado.

receive comprueba sesión y generación, persiste la notificación y reserva exclusivamente el id recibido. Una notificación previa a la activación, de otro ámbito o con colisión no dispara envíos. prepare requiere una notificación de orden terminada. Relee la proyección, clasifica sólo las órdenes de ese grupo y verifica las evidencias. Si son suficientes, decide y registra una intención. El despachador sólo publica identificadores. La reserva del consumidor exige una nueva validación.

| Evento | Tratamiento |
|---|---|
| Nueva venta | No se añade retraso fijo si cumple los controles |
| Pago pendiente | Sin intención apta. Otra notificación con versión posterior puede confirmar el pago |
| Actualización | Contrastar revisión y clasificaciones. Invalidar lo que perdió vigencia |
| Reentrega | Conservar la obligación original. Si ya existe intención, recuperar su id |
| Cancelación | No iniciar transmisión. Si la operación ya pudo salir, conservar la evidencia |
| Conciliación histórica | Sólo lectura sobre intenciones concretas. Sin barrido de ventas |
| Reevaluación administrativa | El contrato de decisión local no llama a automatic |

La aplicación no inicia el circuito en el entorno habitual. El administrador no puede activar el mecanismo desde la web.
