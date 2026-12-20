# F10.2B.3B.2A · Cambios de implementación

1. oauth.cjs valida presencia, tipo, longitud, caracteres RFC, conjunto permitido y requisitos en ese orden. Solo canonicaliza después de aprobar. Un elemento desconocido invalida la respuesta completa.
2. El coordinador persiste únicamente motivos estáticos de rechazo y, si todo está validado, la cadena canónica en el flujo held. Falta de refresh cierra el flujo. La identidad se comprueba con comparación exacta antes de custodiar.
3. server.cjs traduce los diagnósticos manteniendo compatibilidad con scope_invalid histórico. Delega los metadatos al mediador sin generar correlaciones alternativas.
4. egress.cjs propaga metadatos al transporte, rechaza intentos distintos de 1 y distingue respuesta, bloqueo e incertidumbre.
5. Se adaptaron las expectativas de los casos anteriores a la política nueva, incluyendo comprobaciones positivas de duplicados y espacios, conservando los casos adversos.

common.cjs aporta cifrado y vinculación. guard_v3.sql controla el presupuesto. apps/api/src/market/connection.ts corresponde al cliente separado con sus propias políticas. No se amplió ese cliente ni se cambiaron esquema, permisos SQL, market_disabled o agentes. scripts/commercial-trial.cjs cuenta respuestas sintéticas del coordinador para su propia prueba, no es la consulta de consumo comercial.
