# F10.2B.2B · Handoff a F10.2B.3 (Autorización puntual real en cuarentena)

> **Regla absoluta:** **NO iniciar `F10.2B.3`** ni `F13.3` hasta que: (1) el propietario complete su aprovisionamiento privado y publicación controlada de `F10.2B.2B`, (2) se aprueben las comprobaciones externas pública y móvil en `ML_MODE=PREPARACION`, y (3) exista autorización expresa independiente para abrir la ventana puntual `AUTORIZACION_PUNTUAL`.

## Prerrequisitos verificables antes de abrir `F10.2B.3`

1. **`F10.2B.2B` publicada y validada externamente:** `manager.lumaes.store` (Access + MFA + login `OWNER` → `Preparación` con botón deshabilitado), `api.lumaes.store/webhooks/mercadolibre` recibiendo HTTPS validado y `demo.lumaes.store` / rutas ajenas devolviendo `404`, con `rem.lumaes.store` intacto.
2. **Respaldo cifrado externo verificado:** existencia de al menos un archivo `.box` válido almacenado **fuera del equipo Windows** y clave base64url de `43` caracteres custodiada aparte ([respaldo-externo.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/respaldo-externo.md)).
3. **Incorporación del `Client Secret` real diferido:** en consola privada del propietario únicamente, ejecutar:
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action InstallClientSecret
   ```
   El sistema escribirá `/keys/api/client` (`1000:1000`, `0400`, sin sobrescribir) conservando todavía `ML_MODE=PREPARACION`.
4. **Topología de egreso mediado para `F10.2B.3`:** preparar el override de servicio contenedor `egress` ejecutando [egress.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/egress.cjs) entre `api` (red interna) y salida HTTPS `443` pública exclusivamente hacia `https://api.mercadolibre.com` (`POST /oauth/token` `authorization_code` y `GET /users/me`), manteniendo bloqueados `refresh_token`, lecturas de órdenes, envíos y mensajería (`market_disabled`).
5. **Revisión de energía del equipo (si sigue en Alternativa A):** confirmar desactivación de suspensión/hibernación automática durante la ventana OAuth para evitar timeouts e estados `uncertain` durante el canje PKCE.
