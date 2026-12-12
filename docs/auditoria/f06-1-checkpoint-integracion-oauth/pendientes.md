# Pendientes tras el cierre

La observación sobre state quedó resuelta mediante la [aclaración autorizada](resolucion-criterio-oauth.md). La etiqueta local ya está creada y verificada. Siguen vigentes los requisitos de preparación comercial descritos al final.

## Antecedente histórico · decisión ya resuelta


La sección 13 pide que ninguna respuesta contenga state. En los dos perfiles, el POST autenticado de inicio devolvió 200 con una URL de autorización cuyo query contiene state. El JSON no tiene un campo superior llamado state, pero sí transporta el valor dentro de url. Este es el mecanismo de correlación previsto en F05 y no constituye por sí solo una filtración de tokens. commercial es falso en los resúmenes y está ausente en la respuesta de inicio y errores sin cuerpo.

No se creó checkpoint-f06-integracion-oauth. El propietario debe decidir si permite expresamente el parámetro de correlación solo en la navegación de autorización o si requiere rediseñar el contrato para evitar entregarlo en la respuesta JSON. No retirar la verificación de state. Cualquier cambio de contrato exige autorización, validación nueva y revisión de la decisión de etiquetar. No hay cambios funcionales en F06.1.

## Requisitos aún vigentes

Antes de la primera conexión comercial verificar DevCenter, permisos, dominios, redirect exacto y PKCE, implementar y comprobar la continuación HTTPS entre api.lumaes.store y manager.lumaes.store sin ampliar la cookie Strict, y filtrar consultas en trazas y proxies. Se requieren custodia de claves externa, recuperación independiente, pruebas de failover y restauración, conciliación de versiones tras pérdida de datos, auditoría y política de revocación. No reactivar refresh inciertos ni conectar credenciales de laboratorio a servicios comerciales.

El emisor de pruebas es volátil. No se ensayaron desconexión física, failover ni restauración. El entorno habitual no se actualizó. Sin F07, diseño UI v06, publicación ni cambios de DNS.
