# Revisión local de seguridad · 13 diciembre 2026

Se cotejaron las rutas y huellas SHA-256 de los 60 candidatos con el contenido revisado de F09 y F10. El inventario adjunto usa bytes de Git para permitir su verificación aun con conversión de finales de línea. Se revisaron nombres, patrones de credenciales y literales en contexto. Sin hallazgos efectivos en el conjunto incorporado.

- OAuth y sesión. Las referencias a códigos, verificadores PKCE, credenciales cliente, tokens y cookies corresponden a protocolos, pruebas sintéticas o valores de ejecución. La coincidencia de cabecera administrativa concatena el nombre de la cookie con una variable. No se conserva una sesión.
- network.ts, operations.ts, monitor.cjs y Dockerfile.monitor. Revisados destinos, concesiones, corte, secretos efímeros y creación de material privado de prueba. Las claves, archivos de autorización, CA y certificados se generan fuera del árbol o durante el ensayo.
- quarantine-restore.sql opera con restricción de destino. Se excluyeron credenciales de Redis y PostgreSQL, archivos .env reales, datos de compradores, imágenes generadas, respaldos, bases, registros íntegros y ZIP. Se conservó .gitignore sin cambios. Las migraciones y utilidades SQL son código fuente.
- Runtime A. Búsqueda de patrones en registros de ensayo sin coincidencias sensibles. 964 claves de la simulación examinadas en Redis, incluidos 262 trabajos de ventas con solo id y owner. Restricción market_disabled validada y cero conexiones fuera de contract/testing en la consulta.

Análisis local sin servicios externos de escaneo. El muestreo de ejecución y los patrones tienen cobertura limitada. No se certifican otros entornos, todo el historial ni la seguridad de un despliegue público. Mantener privados los recursos de ensayo retenidos.
