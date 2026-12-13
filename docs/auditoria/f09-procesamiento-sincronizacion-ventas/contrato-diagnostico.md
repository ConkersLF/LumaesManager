# Diagnóstico administrativo interno

Sales.diagnostics exige UUID y resumen SHA-256 de sesión del servidor, validados con F04 para propietario activo del mismo negocio, alcance y vigencia. La instancia fija vendedor, aplicación, ambiente y generación. Una entrada web futura deberá resolver la sesión en servidor. No se habilitó una ruta pública ni se cambió la interfaz.

La respuesta incluye groups por estado y error con conteos, duplicates, orders, review, incomplete, logisticsReview y oldestMs. PENDING y LEASED son pendientes. DONE indica cierre, FAILED fallo, REVIEW con unsupported indica recurso no tratado. cursors informa modo, tópico, fecha de actualización, finalización, hueco y categoría de error. automationAllowed siempre es falso. No se devuelven eventos, cuerpos externos, compradores, claves, cookies ni trazas.
