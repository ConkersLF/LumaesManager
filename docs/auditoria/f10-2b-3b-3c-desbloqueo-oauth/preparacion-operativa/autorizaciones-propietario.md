# Compuertas y autorizaciones del propietario (Sección 4)

| Compuerta | Estado actual | Efecto observado en esta sesión | Qué se requiere para desbloquear |
| :--- | :--- | :--- | :--- |
| **Inspecciones no destructivas, Git, imágenes, Compose y documentación** | **Autorizada** | Ejecutado al `100%` sin tocar `lumaescommercial` ni mutar código | Concluido |
| **0. Confirmación privada de custodia externa (`H-07`)** | **Pendiente** | Bloquea el inicio de recuperación según Secciones 10 y 24 | Confirmación expresa del propietario sobre copias externas separadas (`D:\RespaldosLumaes\` y `C:\Users\Conkers\.lumaes-custodia\`) |
| **1. Recuperación de contenedores comerciales (`postgres` -> `Up`)** | **Pendiente de autorización** | `7` contenedores permanecen `Exited (255)` conservando `10` volúmenes | Autorización expresa paso por paso tras confirmar `H-07` |
| **2. Creación de checkpoint local Git (`commit` + tag)** | **Pendiente de autorización** | Working tree con cambios locales intactos sobre `49421b6` | Revisión del listado en [`estado-git-y-checkpoint.md`](estado-git-y-checkpoint.md) y orden explícita |
| **3. Instalación privada de `Client Secret`** | **Pendiente de autorización** | Diferido sin sobrescribir ni inspeccionar secretos | Ejecución interactiva directa por propietario tras recuperar base y validar `Seller ID` |
| **4. Aprovisionamiento de `egress` (`AddEgress`)** | **Pendiente de autorización** | `lumaescommercial_egresskey` sigue inexistente | Autorización expresa tras `InstallClientSecret` (o validación previa) |
| **5. Despliegue de imagen candidata `:3c-identity-remediacion-02`** | **Pendiente de autorización** | Contenedores Node comerciales siguen en `:2a` | Autorización expresa tras recuperar PostgreSQL y confirmar paridad `$id3c` |
| **6. Recuperación de Cloudflare Tunnel (`TunnelUp`)** | **Pendiente de autorización** | `connector-1` en `Exited (255)`, sin modificar DNS ni configuración | Autorización expresa tras `VerifyClosed` en `PREPARACION` |
| **7. Activación simétrica de política candidata (`$rev3c`)** | **Pendiente de autorización + Bloqueo Secc. 9** | `LUMAES_IDENTITY_REVIEW` inactivo (`strict-classic`) | Autorización de Alternativa A + corrección dirigida previa en `CloseAuthWindow` antes de cualquier futuro `OpenAuthWindow` |
