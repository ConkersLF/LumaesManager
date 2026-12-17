# F10.2B.2B · Validación pública controlada (pendiente de ventana autorizada)

> **Estado: NO EJECUTADA.** Durante esta actividad **no** se autorizó ni se ejecutó la publicación en Cloudflare/DNS ni se ingresaron credenciales privadas en `lumaescommercial`. Todas las comprobaciones públicas deberán ejecutarse únicamente después de que el propietario complete [guia-propietario.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/guia-propietario.md) y autorice explícitamente la ventana de verificación externa en **`ML_MODE=PREPARACION`**.

## 1. Diferencia entre validación privada completada y validación externa pendiente

- **Ya verificado en bucle interno HTTPS/Docker:** `server.cjs` (`proxy`/`web`/`api`/`receiver`), TLS SAN (`ERR_TLS_CERT_ALTNAME_INVALID`), `404` en `demo.lumaes.store` y rutas arbitrarias (`/lab`, `/admin/sales`), `403` en `prepare`/`callback`/`/start` bajo `PREPARACION`, botón `<button disabled>Conectar</button>`, roles SQL negativos (`10` consultas `42501`) y latencia local de recepción (`4.205 ms` P95).
- **Pendiente de verificación real en Internet (tras autorización del propietario):**
  1. Resolución DNS proxyeada Cloudflare para `manager.lumaes.store` y `api.lumaes.store`.
  2. Certificados HTTPS Edge válidos emitidos por Cloudflare y conexión mTLS/CA verificada `cloudflared` → `https://proxy:8443` sin `noTLSVerify`.
  3. Desafío **Cloudflare Access + MFA** previo a alcanzar `https://manager.lumaes.store/integracion/mercadolibre`.
  4. Login `OWNER` correcto → vista `Preparación` con botón deshabilitado (`ML_MODE=PREPARACION`).
  5. Sin desafío interactivo Access:
     - `GET https://api.lumaes.store/auth/mercadolibre/prepare?state=probe` → HTTP **`403`** y `cache-control: no-store`.
     - `GET https://api.lumaes.store/auth/mercadolibre/callback?state=probe` → HTTP **`403`** y `cache-control: no-store`.
     - `POST https://api.lumaes.store/webhooks/mercadolibre` con cuerpo inválido o `application_id` ajeno → HTTP **`400`** (nunca desafío HTML Access) + ensayo único no comercial con envelope sintético permitido o verificación de rechazo controlado sin contaminar ventas reales.
     - `GET https://api.lumaes.store/cualquier-ruta` y `https://demo.lumaes.store/` → HTTP **`404`**.
  6. Comprobación externa de puertos en IP pública del propietario: puerto `5432`, `6379` y `8443` no accesibles directamente.
  7. `rem.lumaes.store` operando normalmente sin interrupción ni alteración.

## 2. Prohibiciones durante la comprobación pública de F10.2B.2B

- **Prohibido** pulsar autorización real en Mercado Libre, iniciar `AUTORIZACION_PUNTUAL`, introducir códigos OAuth reales o consultar órdenes/mensajes reales.
