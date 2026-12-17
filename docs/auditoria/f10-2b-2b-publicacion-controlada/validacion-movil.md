# F10.2B.2B · Lista de validación desde computadora, teléfono móvil y red externa

> **Estado: NO EJECUTADA.** Pendiente de completar primero la publicación externa autorizada descrita en [validacion-publica.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/validacion-publica.md).

## Procedimiento para ejecutar cuando el propietario publique el túnel

1. **Navegador de escritorio en red local (o VPN/hotspot):**
   - Abrir `https://manager.lumaes.store/integracion/mercadolibre`.
   - Verificar aparición de pantalla **Cloudflare Access** + autenticación **MFA**.
   - Iniciar sesión administrativa con usuario **`OWNER`** y contraseña privada (`>= 20` caracteres).
   - Confirmar título `Mercado Libre`, estado `Preparación`, botón **`Conectar` deshabilitado** y cabecera sin almacenamiento en caché (`no-store`).
   - Abrir `https://demo.lumaes.store/` → verificar respuesta **HTTP `404`** (sin interfaz ni fugas).
2. **Teléfono móvil desde datos celulares (red externa ajena a la LAN doméstica):**
   - Confirmar que el panel **no** depende de IPs LAN ni de puertos abiertos en el router (`0` reglas port-forwarding).
   - Verificar rechazo **Cloudflare Access** si se usa una cuenta no incluida en la política **Allow** y exigir **MFA** con cuenta autorizada.
   - Repetir acceso `OWNER`, comprobar legibilidad responsive del formulario mínimo de cuarentena y cerrar sesión (`POST /logout` cuando aplique / expiración de cookie).
   - Comprobar en paralelo que `https://rem.lumaes.store` (Guacamole) mantiene su funcionamiento normal independiente.
3. **Verificación posterior de logs del equipo:**
   - Inspeccionar `docker compose -p lumaescommercial ... logs --tail 50` para confirmar **ausencia absoluta** de query strings OAuth, contraseñas, cookies o errores TLS en `connector`.
