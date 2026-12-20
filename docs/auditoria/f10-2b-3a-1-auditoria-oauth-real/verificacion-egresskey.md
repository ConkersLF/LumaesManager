# Verificación no destructiva del volumen `lumaescommercial_egresskey` · F10.2B.3A.1

---

## 1. Inspección ejecutada sobre `lumaescommercial_egresskey`

Comandos no destructivos ejecutados sin crear ni modificar volúmenes ni contenedores comerciales:

1. **Existencia y metadatos (`docker volume inspect lumaescommercial_egresskey`):**
   ```json
   {
     "CreatedAt": "2026-12-17T23:42:51Z",
     "Driver": "local",
     "Labels": null,
     "Mountpoint": "/var/lib/docker/volumes/lumaescommercial_egresskey/_data",
     "Name": "lumaescommercial_egresskey",
     "Options": null,
     "Scope": "local"
   }
   ```
2. **Contenedores asociados (`docker ps -a --filter volume=lumaescommercial_egresskey`):**
   - Resultado: **vacío** (`0` contenedores en ejecución o detenidos adjuntos).
3. **Inspección de contenido en solo lectura (`--mount type=volume,src=lumaescommercial_egresskey,dst=/inspect,readonly,volume-nocopy`):**
   - Resultado: **`[]`** (`0` archivos, `0` directorios, ausencia total de material criptográfico, llaves, certificados o contraseñas).

---

## 2. Compatibilidad empírica con `AddEgress`

Se reprodujo exactamente la misma condición en el proyecto sintético `b3a1rec` creando primero un volumen vacío sin etiquetas mediante `docker volume create b3a1rec_egresskey` y ejecutando después `provision add-egress` con `compose.commercial.egress.yaml`:

- **Código de salida:** `0` (`EGRESS_PROVISIONED_OK`).
- **Advertencia emitida por Docker Compose:**
  `level=warning msg="volume \"b3a1rec_egresskey\" already exists but was not created by Docker Compose. Use \`external: true\` to use an existing volume"`
- **Motivo técnico:** `compose.commercial.egress.yaml` no rechaza volúmenes existentes no etiquetados en `docker compose run` (solo advierte), y `commercial-provision.ps1` `VerifyProvision` no exige etiquetas Compose sobre `egresskey` (solo `provision.cjs check-egress` valida archivos internos, dueño `1000:1000` y permisos `0400` en `/keys/egress`).

---

## 3. Riesgos y recomendación de saneamiento autorizado

- **Riesgo de conservarlo tal como está:** Ningún riesgo criptográfico ni bloqueo de `AddEgress`, pero mantendrá permanentemente la advertencia de volumen externo en cada comando Compose y carecerá de las etiquetas `com.docker.compose.project=lumaescommercial` y `com.docker.compose.volume=egresskey`.
- **Riesgo de eliminarlo ahora sin control:** Prohibido por restricciones de `F10.2B.3A.1` (no eliminar ningún volumen durante la auditoría).
- **Precondiciones antes de eliminarlo (cuando el propietario lo autorice en `F10.2B.3B`, antes de `AddEgress`):**
  1. Verificar que sigue sin contenedores adjuntos (`docker ps -a --filter volume=lumaescommercial_egresskey`).
  2. Verificar nuevamente que `Labels` sea `null` y su contenido esté vacío (`docker volume inspect lumaescommercial_egresskey` y listado en solo lectura).
  3. Confirmar que NO se haya ejecutado todavía `AddEgress` ni exista ningún archivo dentro.
- **Comando exacto sugerido para el propietario (cuando autorice su limpieza previa a `AddEgress`):**
  ```powershell
  docker ps -a --filter volume=lumaescommercial_egresskey
  docker volume inspect lumaescommercial_egresskey
  docker volume rm lumaescommercial_egresskey
  ```
  Inmediatamente después, al ejecutar `.\scripts\commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial`, Docker Compose recreará `lumaescommercial_egresskey` con etiquetas limpias (`com.docker.compose.project=lumaescommercial`, `com.docker.compose.volume=egresskey`).
