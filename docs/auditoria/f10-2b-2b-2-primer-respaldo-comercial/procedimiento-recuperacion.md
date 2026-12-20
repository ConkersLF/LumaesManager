# Procedimiento de recuperación y distinción de alcances

## 1. Distinción explícita entre niveles de prueba y recuperación

No deben confundirse cuatro operaciones con alcance diferente:

1. **Verificación de respaldo real (`Backup` + `Verify`)**: valida cifrado `AES-256-GCM`, integridad y carga temporal en `restore_<hex>` contra la instalación original (`i.id === b.id`), eliminando después la base temporal. No comprueba por sí sola reconstrucción desde cero de contenedores y volúmenes vacíos.
2. **Restauración sintética en el mismo host (`b2b2rec`)**: comprobada en F10.2B.2B.2 destruyendo por completo una instancia sintética paralela y ejecutando `Rehydrate -DeferClient` sobre 8 volúmenes vacíos hasta verificar identidad preservada, estado `DESHABILITADO`/`stopped=true`, salud mTLS y `ZERO_ACTIVITY`. Acredita el flujo completo en código, **no** sustituye la recuperación física tras pérdida de equipo.
3. **Restauración completa del respaldo real**: solo debe ejecutarse ante reemplazo o daño de host/volúmenes, **nunca en paralelo manteniendo activa la instancia original** para evitar conflictos de sesiones o notificaciones divididas; si hubiera instancias previas alcanzables, aplicar primero `EmergencyStop` y detener su túnel antes de restaurar en un nodo nuevo.
4. **Recuperación ante pérdida física del servidor**: requiere disponer de **ambos** elementos almacenados fuera del equipo caído: (a) archivo `.box` externo y (b) clave de `43` caracteres en gestor/bóveda separada, además del repositorio en una revisión compatible (ej. `checkpoint-f10-2b-prepublicacion-comercial` + `F10.2B.2B.1`/`2B.2B.2`) y la reentrada privada del `Client Secret` y credencial del túnel si ya estuvieran en uso.

## 2. Pasos de recuperación en Windows / Docker Desktop (`Rehydrate`)

Sobre un host limpio o proyecto nuevo sin volúmenes previos:

1. Clonar/desplegar la revisión aprobada y construir la imagen:
   ```powershell
   docker build -f infrastructure\commercial\Dockerfile -t lumaescommercial:2a .
   ```
2. Ejecutar rehidratación con el `.box` externo y la clave independiente de `43` caracteres:
   - Si todavía no se ha instalado el `Client Secret` real (`client_deferred=true`):
     ```powershell
     powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action Rehydrate -DestinationPath "<RUTA_EXTERNA_DEL_BOX>" -DeferClient
     ```
   - Si el `Client Secret` ya fue emitido y custodiado aparte:
     ```powershell
     powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action Rehydrate -DestinationPath "<RUTA_EXTERNA_DEL_BOX>"
     ```
3. Confirmar integridad en frío antes de cualquier arranque de red o túnel:
   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action VerifyProvision
   ```
4. Verificar que la instancia restaurada arranque en **`mode=DESHABILITADO` y `stopped=true`** (con todas las `panel_sessions` revocadas y las claves mTLS/DB/Redis regeneradas limpiamente).
5. Instalar nuevamente la credencial de Cloudflare Tunnel (o emitir nuevo túnel) y reactivar solo tras verificación explícita y autorización del propietario.
