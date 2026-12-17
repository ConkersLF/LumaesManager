# F13.2 · handoff f13 3 decisiones mensajeria

Propuesta futura. El disparador candidato es un SalesEffect de orden confirmado y compatible con la generación vigente. Comprobar la revisión actual de SalesOrder, las SalesLine activas, reglas del catálogo y versiones de plantillas antes de producir una evaluación. El destino sería una decisión reproducible en DecisionRecord, con evidencia de cada regla y motivo de bloqueo. Un evento repetido sobre la misma evidencia no debe crear otra decisión incompatible.

Separar capacidades nuevas para consultar catálogo, evaluar y preparar decisiones. No reutilizar SALES_READ como autorización de transmisión. La transición eventual hacia SendIntent debe preservar SendKey y sus mecanismos de exclusión. Si ya hay evidencia de envío o resultado UNCERTAIN, detener la preparación que pudiera duplicarlo y exigir revisión. Mantener ventas incompletas, canceladas, con versiones ambiguas, reglas ausentes, pagos sin evidencia o respuestas entrantes fuera de automatización.

Revalidar autoridad, generación, vigencia, corte, respuesta del comprador, estado de pago y revisión de plantilla antes de cualquier efecto futuro. Las pruebas pendientes deben cruzar eventos desordenados, dos evaluadores, cambio de regla, revocación, lectura tardía y pérdida de respuesta. Antes de habilitar incluso un transmisor privado integral, F13.4 debe demostrar recepción continua, correlación, recuperación de huecos y barreras de respuesta. No se implementaron estos pasos ni se inició F13.3.

