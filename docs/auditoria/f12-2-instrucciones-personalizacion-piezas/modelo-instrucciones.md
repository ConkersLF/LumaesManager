# F12.2 · modelo instrucciones

PiecePlan admite common, groups y units. Cada bloque acepta campos de PieceFields. El diseño principal lo determina CatalogRule.design. Con additional se admiten name, text, phrase, date, logo, design, notes y file. Sin adicionales se admite el diseño configurado y notas, con referencia para logo o diseño. Todo valor exige texto no vacío de hasta 256 unidades UTF-16 sin controles ASCII. file se coteja con la lista autorizada.

El contenido y el motivo se cifran juntos. Se autentican ámbito, venta, línea, id, versión, revisión, regla, cantidad, asignación, actor y evaluación. No hay inferencia por título. Las fechas de grabado se conservan como texto.

