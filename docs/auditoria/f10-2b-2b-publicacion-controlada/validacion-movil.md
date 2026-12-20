# F10.2B.2B · Validación desde computadora, teléfono móvil y red externa (EJECUTADA)

> **Estado: APROBADA.** Comprobada presencialmente por el propietario tanto en navegador de escritorio como en teléfono móvil desde red externa (datos celulares), manteniendo `ML_MODE=PREPARACION`, cero puertos abiertos en router y cero operaciones reales.

## Resultados reales comprobados

1. **Navegador de escritorio (`https://manager.lumaes.store/integracion/mercadolibre`):**
   - Superó **Cloudflare Access** (Google Auth) y registro/verificación **MFA TOTP** (Google/Microsoft Authenticator, habilitando `App Launcher` con política `Solo Luis` y `Deshabilitar MFA` solo en dicho portal para permitir el registro inicial).
   - Login **`OWNER`** autenticado contra `web` → mostró título `Mercado Libre`, estado **`Preparación`** y botón **`Conectar` deshabilitado**.
2. **Teléfono móvil desde datos celulares (red móvil externa ajena a LAN):**
   - Acceso a `https://manager.lumaes.store/integracion/mercadolibre` superó Access + MFA + login **`OWNER`**, presentando la misma vista **`Preparación`** legible en pantalla móvil sin puertos expuestos en el router (`0` reglas NAT/port-forwarding).
3. **Auditoría posterior de logs y base de datos (`lumaescommercial`):**
   - `LIVE_QUARANTINE`: `PREPARACION | stopped=false | gen=1 | n=0 | f=0 | p=0 | j=0 | sessions=2 | audit=0` (únicamente las `2` sesiones administrativas `OWNER` de PC y móvil).
   - `docker logs` en `proxy`, `web`, `api`, `receiver` y `connector`: **cero** registros de query strings, cookies, contraseñas, tokens o errores TLS.
