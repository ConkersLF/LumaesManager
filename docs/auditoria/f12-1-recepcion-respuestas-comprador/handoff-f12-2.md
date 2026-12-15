# F12.1 · handoff f12 2

Propuesta sin implementar. Referenciar BuyerReply y la observación verificada ReplySource junto con SalesOrder, SalesLine, producto, variante y cantidad. Validar la revisión de la línea en cada aprobación. Distinguir mensaje recibido, posible instrucción, propuesta parcial, ambigüedad y suficiencia administrativa confirmada.

Modelar una especificación versionada por línea con nombre, texto, frase, fecha, diseño, logotipo y referencia de archivo protegido. Permitir una instrucción común con cantidad y grupos por rangos de ordinales, además de excepciones individuales. Para 100 piezas idénticas basta un grupo 1–100. Para 50 con dos variantes separar las líneas. Para 20 nombres diferentes permitir importación en bloque con revisión de correspondencia. Para grupos 8+7+5 validar que sean disjuntos y cubran exactamente las 20. Nunca contar dos veces una unidad.

Una corrección propuesta crea otra revisión que enlaza mensajes de origen y conserva la versión sustituida. Exigir aprobación explícita y registrar actor, fecha, motivo y cobertura. Si producción ya comenzó, bloquear para revisión. La información incompleta no libera trabajo. Antes de exponer texto implantar custodia y descifrado auditado. Para arte exigir referencias verificadas, límites, validación de contenido y acceso mínimo. Sin apertura automática de URLs.
