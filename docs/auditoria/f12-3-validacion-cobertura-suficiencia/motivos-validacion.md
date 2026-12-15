# F12.3 · motivos validacion

| Código | Interpretación |
| --- | --- |
| NO_PLAN, NO_EVALUATION | Falta especificación con evaluación vinculada |
| UNASSIGNED | Al menos un ordinal carece de campos |
| NO_REQUIREMENTS | Faltan requisitos explícitos válidos |
| MISSING_NAME, MISSING_TEXT, MISSING_PHRASE, MISSING_DATE | Campo ausente en alternativas aún incumplidas |
| MISSING_LOGO, MISSING_DESIGN, MISSING_FILE, MISSING_NOTES | Faltante en una alternativa configurada |
| FILE_PENDING, FILE_BLOCKED | Referencia pendiente o inadmisible |
| CONFLICT | Dos campos excluyentes están presentes |
| UNAVAILABLE, DAMAGED | Material ausente o autenticación fallida |
| UNKNOWN, AMBIGUOUS | Clasificación pendiente |
| INVALID_QUANTITY | Cantidad fuera del dominio discreto |
| SALE_REVIEW, CANCELLED | Venta incierta o cancelada |
| STALE, RULE_CHANGED, QUANTITY_CHANGED, CATALOG_STALE | Entrada comercial desactualizada |
| SOURCE_INVALID, SOURCE_REVIEW, MESSAGE_REVIEW | Vínculo inválido, evidencia incierta o mensaje por revisar |

Si fallan todas las alternativas se informa la unión de sus faltantes. Mostrar también alternatives para evitar presentar esa unión como una lista de obligaciones simultáneas.

