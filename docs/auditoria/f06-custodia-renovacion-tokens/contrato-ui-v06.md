# Contrato administrativo de testing

Origen web:3000. Ruta /auth/mercadolibre/connection en BFF y API interna. El guard F04 exige sesión válida, usuario activo y rol OWNER del negocio de laboratorio. Sin selector arbitrario de negocio o vendedor. Respuestas privadas sin caché.

- GET devuelve estado y metadatos disponibles. Campos status, provider, environment, seller, authorizedAt, renewedAt, expiresAt, reviewAt, scope, error, endedAt, reauthorize y commercial siempre falso. Las fechas se serializan en ISO 8601. Sin fila se devuelven status DISCONNECTED y los indicadores. AUTHORIZATION_PENDING es transitorio en Redis y no se expone por este GET.
- POST en la misma ruta solicita desvinculación local. Requiere Origin exacto, contexto same-origin y cabecera x-lumaes-action con valor disconnect. El BFF transmite la acción interna F04. El cuerpo no elige destino. Tras la operación se devuelve el resumen. No se comunica una revocación al vendedor ni al proveedor.
- Para solicitar una nueva autorización usar POST /auth/mercadolibre/start y la continuación F05. El resultado simulated solo indica éxito del ensayo. Volver a consultar la conexión. No hay acción para repetir manualmente un refresh incierto.
- 401 exige autenticación, 403 deniega acceso u origen y 503 indica dependencia no disponible. La ruta interna puede no existir sin overlay. No se entregan credenciales, material de cifrado, códigos, state ni identificadores de intentos.

## Bloqueo previo a producción

Propuesta para api.lumaes.store y manager.lumaes.store. Mantener cookie administrativa host-only en manager con Secure, HttpOnly y SameSite=Strict. La API recibe la redirección, valida parámetros y genera un ticket opaco efímero de un uso, sin canjear todavía el código. Conservar del lado servidor el contexto protegido. Enviar al destino fijo del panel, retirar el ticket del historial y finalizar con POST del mismo origen, sesión original, comprobación CSRF y consumo atómico. Nada de Domain global ni autorización basada únicamente en el ticket.

Antes de operar probar HTTPS real bajo control, certificados, proxy y hosts confiables, filtrado de consultas en trazas, CSP, no-referrer, cookies en Chromium, Firefox y WebKit, ausencia en retorno externo, navegador ajeno, redirección manipulada, revocación, pestañas simultáneas y caída de infraestructura. Esta continuación entre subdominios no está implementada.
