# Guia operativa corregida

Guía futura bloqueada. Sustituye las instrucciones anteriores de cierre y detención. Requiere H-07, revisión independiente, recuperación autorizada, paridad de imágenes e ID aprobado. Usar el mismo controlador y overlay compose.commercial.close-3c.yaml durante todas las transiciones. No mezclar con la imagen remediacion-02 ni usar AllowLegacy2A.

1. Invocar CloseAuthWindow para cerrar admisión incluso cuando exista trabajo en vuelo. Registrar resultado por ventana y código del proceso.
2. Ante error, espera agotada o incertidumbre, detener el procedimiento. Mantener API, Egress y Web vivos. No reabrir, reintentar el canje, recrear ni ejecutar EgressDown. Consultar de nuevo mediante CloseAuthWindow cuando exista evidencia de finalización.
3. Si la incertidumbre persiste, contrastar journal, api_audit, contadores, generación y evidencia del proveedor sin extraer secretos. Escalar al propietario, revocar externamente cuando corresponda y documentar. No hay anulación automática. STOP solo ante emergencia expresa.
4. Solo tras CLOSED_AND_RECONCILED y código 0, contrastar modo efectivo, custodia y estado de contenedores. EgressDown vuelve a verificar SQL. Si falla, detenerse. Tras éxito verificar aislamiento, respaldo cifrado y custodia externa. No seguir automáticamente a otra fase.
