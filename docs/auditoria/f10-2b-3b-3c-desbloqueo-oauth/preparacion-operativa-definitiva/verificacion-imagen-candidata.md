# Verificación de imagen candidata autorizable (`Sección 9`)

Antes de promover contenedores comerciales se comprobó mediante `docker image inspect` que la imagen candidata permaneció sin deriva ni sobrescrituras:

- **Imagen candidata verificada:** `lumaescommercial:3c-close-01`
  - **ID efectivo:** `sha256:05f0b7d4399953b14aa372733c256d5ec937535cd7eefb550b5016b67eeb9cde` (coincide exacto con el esperado).
- **Imagen base anterior conservada:** `lumaescommercial:3c-identity-remediacion-02`
  - **ID efectivo:** `sha256:78ed501017b120060a298a5f6ea19f01092082c005c82e7b1066e26d1842364a` (preservada intacta junto con `:2a`).
- **Correspondencia:** `14/14` huellas SHA-256 en `/workspace/commercial/` coinciden exactamente con el commit `110c427`, sin reconstruir ni sobrescribir imágenes previas (`admin.cjs` `1b5d8de4...`, `oauth.cjs` `fbcb3204...`, `egress.cjs` `f7d67d91...`, `server.cjs` `6d19bc8a...`, `scope-policy.cjs` `df1506c0...`).
- **Compatibilidad de herramientas:** `migrate` con `:3c-close-01` ejecutó satisfactoriamente `drain-status`, `backup` y `verify` contra `lumaescommercial-postgres-1`.
