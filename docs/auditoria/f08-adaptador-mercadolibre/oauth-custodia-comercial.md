# Identidad y custodia

El propietario activo debe tener sesión F04 vigente del negocio. El inicio produce parámetros sin URL navegable. Redis conserva durante 600 segundos la asociación del resumen de state con sesión, actor, vínculo, generación y redirect exacto. El consumo Lua es de un solo uso. Se deriva el verificador por HMAC con nonce y se usa el desafío S256 de F05. La respuesta del canje debe incluir tipo, vigencia, scopes exigidos, dos credenciales distintas y vendedor previsto. Se confirma con users/me y MLM antes de persistir, revalidando sesión y generación dentro de la transacción.

Se adaptó el patrón de F06 sin abrir su tabla sintética. AES-256-GCM usa IV aleatorio por campo y autentica propósito, clave, identidad, actor, generación, versión, vencimiento y permisos. rekey recifra bajo clave nueva. Fallos de autenticidad o de clave impiden lectura. Antes de operar se necesitan claves independientes gestionadas, copia segura y ensayo de recuperación.

reviewDue recorre únicamente la lista explícita del servidor. reviewAt anticipa el menor entre dos minutos y 10 % de vigencia. Se reclama por versión y estado, se comprueba intento antes de enviar y se publica solo si aún coincide. Un intento abandonado por más de 30 s pasa a incertidumbre en otra revisión. No se repite un canje ambiguo. El servicio productivo renew no está conectado a este barrido. No se programaron trabajos.

## Bloqueo de navegador

No se ensayaron tres orígenes HTTPS con certificados privados y navegador. El laboratorio HTTP interno no demuestra SameSite ni el retorno entre dominios. Antes de autorizar, reproducir manager, api y demo bajo un dominio de prueba privado con TLS confiable local y un cuarto sitio ficticio externo. Mantener la cookie Strict exclusiva de manager. Al inicio autenticado y con CSRF, guardar en servidor el vínculo y un desafío del navegador. Preparar en api una cookie de correlación opaca, Secure, HttpOnly, host-only, Lax para el retorno GET, de vida breve. No compartir la sesión.

En producción el callback registrado es https://api.lumaes.store/auth/mercadolibre/callback. Propuesta pendiente de implementar: validar correlación y reservar una única respuesta en servidor con TTL corto, sin logs, caché ni referer. Redirigir a una ruta fija y limpia en manager.lumaes.store. Tras cargar esa página, finalizar con POST del mismo origen, CSRF y la sesión original. Resolver la reserva por sesión y navegador en el backend y consumir state una sola vez antes del canje. Nunca reenviar parámetros sensibles a manager ni aceptar destinos del usuario. demo.lumaes.store queda excluido del flujo, CORS y cookies.

Probar retorno correcto, sesión vencida o cambiada, dos navegadores, estado repetido, vinculación cruzada, redirección manipulada, pestañas simultáneas y ausencia de secretos en historial administrativo, telemetría y proxy. Sin esta evidencia se prohíbe el primer enlace.
