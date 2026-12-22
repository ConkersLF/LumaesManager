# Pruebas negativas

commercial-environment.test.ts mantiene casos clásicos y agrega cuatro casos parametrizados más aserciones de flujo. Se ensayaron variantes MP, mezcla opaca, pagos, identidad ajena, 500, STOP, persistencia fallida y replay. Los casos comunes cubren 401/403/429, timeout, falta de refresh, expiración y fallos de auditoría. La prueba PostgreSQL comprueba denegación al rol panel (42501). No se simularon todas las carreras con procesos reales ni cada fallo con cada tipo de scope.
