# F12.6 · filtros paginacion

BoardQuery admite filters opcional. sale exacta de 1–30 dígitos positivos, item MLM seguido de 1–30 dígitos positivos, sku exacto de hasta 100 caracteres, status comercial en minúsculas, category, approval, production (estado efectivo de alguna unidad), incident y pendingMessage booleanos. item y sku deben coincidir en la misma línea. Las condiciones se combinan con AND y la fila conserva todas sus líneas. No se acepta texto libre de compradores ni contenido.

from inclusivo y to exclusivo filtran SalesOrder.observed. Se exige UTC canónico YYYY-MM-DDTHH:mm:ss.sssZ. La fecha inexistente, formato distinto o from >= to produce 400. Convertir cada límite civil con mexicoMidnight de @lumaes/contracts en America/Mexico_City. Para el 14 de diciembre de 2026 usar 2026-12-14T06:00:00.000Z y 2026-12-15T06:00:00.000Z. Calcular el siguiente día civil antes de convertirlo.

page de 1 a 1000000, size de 1 a 50, predeterminados 1 y 20. sort desc predeterminado o asc, observado e id interno en el mismo sentido. La respuesta refleja filtros, sort, total y página. Página posterior al final devuelve rows vacío con total intacto. Reiniciar page al filtrar. Cambios concurrentes entre peticiones pueden desplazar filas.

