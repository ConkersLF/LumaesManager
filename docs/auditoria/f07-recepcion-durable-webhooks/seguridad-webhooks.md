# Seguridad y límites

La activación exige APP_ENV y RESOURCE_ENV de testing, ML_MODE disabled, simulador local admitido por F03 y F07_PROFILE fixture. El overlay añade una credencial aleatoria F07_RANDOM de 32 hexadecimales minúsculos como F07_SECRET en API. Debe ser independiente por proyecto. Se compara el Bearer de laboratorio en tiempo constante para igual longitud. Es un control interno del emisor ficticio, no una firma ni una credencial oficial. No reutilizarlo en un servicio público.

| Amenaza | Medida aplicada | Límite |
|---|---|---|
| Suplantación | Red privada, perfil explícito, credencial sintética, aplicación y vendedor fijos. Se rechazan Origin, Cookie y encabezados Forwarded y X-Forwarded-For no vacíos | El formato del aviso no autentica al proveedor |
| Bypass administrativo | Solo el POST registrado en la ruta exacta usa la política independiente. El diagnóstico pasa por el guard F04 | No abrir rutas ni compartir cookies |
| Saturación y repetición | 4096 bytes, ventana fija global de 1000 solicitudes por segundo por proceso y deduplicación en PostgreSQL | El contador es local. Antes de publicar hacen falta límites de borde distribuidos y dimensionamiento |
| SSRF y rutas manipuladas | Validación por tópico sin construir destinos HTTP. No se siguen URLs ni consultas del payload | Revalidar F08 con orígenes fijos y autorización específica |
| Información personal | Sin cuerpos brutos, mensajes o secretos en los trabajos y sin trazas en las respuestas de prueba | Los identificadores son sintéticos. Redactar también proxies y observabilidad en entornos futuros |
| Reentrega maliciosa | Job ligado a recibo, reserva y ámbito. No se confía en un estado comercial del webhook | Sin ID no existe deduplicación inequívoca |

La [guía de Marketplace](https://developers.mercadolibre.com.mx/en_us/manage-questions-answers/application-security) considera HTTPS, control de origen, mitigación de abuso y cotejo independiente por API. No se implementó una lista estática de IP. Si se adopta, revisar las [direcciones oficiales](https://developers.mercadolibre.com.mx/en_us/introduction-services/products-receive-notifications), actualizarlas bajo control y fijar proxies confiables. No usar encabezados arbitrarios del cliente. No se verificó un algoritmo de firma aplicable a Marketplace. Se requiere corroborar este punto antes de tráfico real.

La red de ensayo usa HTTP interno sin puertos del host. Mantener bloqueada la exposición hasta tener TLS, protección de borde, autorización expresa y verificación independiente. Las credenciales de prueba y los registros de ejecución quedan fuera del ZIP.
