# Riesgos y alcance

R2 sigue abierto para producción. El ensayo valida recepción interna y procesamiento recuperable en contratos aislados. No hay verificación pública de origen, despliegue ni observación del comportamiento real del proveedor. Las interrupciones nuevas se simularon mediante barreras y pérdida de reserva, además de una prueba separada de caída real de Redis.

Pendientes de operación futura: barrido supervisado, gestión de generaciones retiradas y filas fallidas, reconciliación recurrente de intervalos antiguos, gestión de huecos, atención de versiones ambiguas y validación de disponibilidad por tópico. Solo órdenes y envíos tienen proyección. Avisos de otros tópicos requieren revisión. El diagnóstico es un servicio interno autenticado. No se añadió endpoint de administración ni interfaz.

No hay catálogo comercial autorizado, identidad de pieza, asignación de instrucciones, conversación materializada ni recuperación ilimitada. Rigen los [bloqueos de F10](handoff-f10.md). Sin autorización de inicio de esa fase.
