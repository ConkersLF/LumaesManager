# Transferencia al siguiente agente
Última intervención: fase 1 documental, 2026-11-28. El árbol comenzó vacío; ahora contiene diseño y criterios de aceptación. Consultar [estado](PROJECT_STATUS.md), [ADR](decisions/ADR.md), [diagrama y secuencias](diagrams/ARQUITECTURA.md) y [roadmap](ROADMAP.md) después de las instrucciones raíz.

El recorrido prioritario parte de un aviso durable, consulta venta vigente, clasifica partidas y evalúa elegibilidad por conversación. El caso ambiguo suspende reenvíos. Comprobar en la futura implementación la unicidad comercial aunque se repita el aviso o cambie la versión de regla. La evidencia de motivos documentados no concede un permiso efectivo al vendedor.

Próxima actividad autorizada: revisión o corrección documental dentro de F1. Antes de F2 esperar orden expresa, elegir runtime del proyecto, confirmar ruta de ejecutables y revisar colisiones. Pendientes de validación futura: composición de dependencias, semántica real del canal, restauración, pruebas y umbrales de operación. Ver [riesgos](RISKS.md) y [acta](handoff/VERIFICACION.md).

Conservar raíz D:, separación de servicios y almacenamiento, datos ficticios y automatizaciones apagadas. Sin modificaciones de sistema, túneles, rem.lumaes.store ni recursos de otros proyectos. No sustituir tecnología ni anticipar otra fase sin documentar y obtener la autorización que corresponda. Un solo agente por archivo.
