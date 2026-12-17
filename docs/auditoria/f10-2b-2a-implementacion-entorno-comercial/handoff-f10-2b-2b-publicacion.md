# F10.2B.2A · Handoff a F10.2B.2B (Publicación controlada)

**Estado:** F10.2B.2B permanece bloqueada hasta autorización expresa del propietario.

## Condiciones cumplidas en F10.2B.2A

- Manifiesto comercial independiente `lumaescommercial` validado y portable a Linux.
- Aprovisionamiento separado por rol, custodia AES-256-GCM con `kid` versionado (`v2.<kid>`), rotación `rekey` y fallo seguro ante pérdida de clave.
- Receptor comercial durable `POST /webhooks/mercadolibre` validado con PostgreSQL (`fsync=on`, `synchronous_commit=on`), sin dependencia de Redis y con respuesta P95 < 10 ms en ensayo local.
- Proxy HTTPS con mTLS opcional/habilitado en instalaciones nuevas, cabeceras restrictivas y denegación explícita de rutas ajenas y `demo.lumaes.store`.
- Respaldo cifrado externo y restauración verificada en base aislada `restore_<hex>` con descifrado validado de tokens en cuarentena.
- Regresión completa del repositorio conservada sin habilitar `market_disabled`, `OAuth` real ni agentes F13.

## Requisitos pendientes para autorizar F10.2B.2B

1. Selección de servidor Linux dedicado, política de respaldo externo automático y responsable operativo.
2. Creación del túnel Cloudflare independiente (sin tocar `rem.lumaes.store`), reglas Access con MFA para `manager.lumaes.store`, certificado TLS confiable en borde/origen y verificación de zona DNS.
3. Decisión explícita sobre si `api.lumaes.store` incorporará un endpoint acotado `/auth/mercadolibre/prepare` para emitir `__Host-flow` en `api` o si el enlace navegador se verificará únicamente en el `POST` de confirmación sobre `manager` (documentado en `callback-oauth.md`).
4. Revisión de permisos WAF/IP en Cloudflare para `POST /webhooks/mercadolibre` según rangos oficiales de Mercado Libre.
5. Mantener `ML_MODE=PREPARACION` durante toda la publicación F10.2B.2B; cualquier vinculación de cuenta real corresponderá exclusivamente a `F10.2B.3` bajo autorización separada.
