# Instrucciones presenciales para el propietario (primer respaldo cifrado)

**No ejecutes `Provision` ni `EmergencyStop` sobre `lumaescommercial`.** Tu instalación ya está aprovisionada y verificada (`GENERATION=1`, `PREPARACION`, `STOP=false`, `CLIENT_DEFERRED`, `ZERO_ACTIVITY`).

El equipo Windows actual solo tiene unidades internas (`C:` y `D:`). Para completar el **primer respaldo comercial cifrado con separación física**, realiza los pasos exactos siguientes en **Windows PowerShell 5.1**:

## Paso 1 — Comprobar que la instalación sigue íntegra antes de respaldar

```powershell
Set-Location D:\Desarrollo\LumaesManager
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action VerifyProvision
```

Debes ver exactamente:
`POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK` y `PREPARACION STOP=false GENERATION=1 CLIENT_DEFERRED ZERO_ACTIVITY`.

## Paso 2 — Conectar el destino externo o preparar el traslado seguro

- **Opción A (Recomendada)**: conecta una **memoria USB dedicada o disco externo USB cifrado** (por ejemplo letra `E:\`) y crea una carpeta de destino, por ejemplo `E:\RespaldosLumaes`.
- **Opción B (Alternativa temporal en disco secundario para moverla de inmediato a almacenamiento remoto cifrado)**: usa una carpeta externa al repositorio, por ejemplo `D:\RespaldosLumaes`, sabiendo que F10.2B.2B.2 no concluye hasta que el `.box` salga del equipo y quede verificado en almacenamiento externo independiente.

## Paso 3 — Generar la clave independiente de recuperación (custodia separada)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action GenerateKey
```

- Se mostrará una cadena de **exactamente `43` caracteres** (`base64url` sin `=`).
- **Guárdala en tu gestor de contraseñas o bóveda física SEPARADA del archivo `.box`**. Nunca guardes un archivo `.txt` con la clave dentro de la misma memoria USB ni en la misma carpeta del respaldo.
- Limpia la pantalla o cierra la ventana después de copiarla (`cls`).

## Paso 4 — Generar y autoverificar el primer archivo `.box` cifrado

Sustituye `<UNIDAD_EXTERNA>` (por ejemplo `E:\RespaldosLumaes\lumaescommercial-prep-gen1.box`):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action Backup -DestinationPath "<UNIDAD_EXTERNA>\lumaescommercial-prep-gen1.box"
```

1. Cuando aparezca el aviso interactivo sin eco, pega o introduce tu clave de `43` caracteres.
2. El script sellará la BD `quarantine`, `vault_keys` y `pkce`, autoverificará la restauración completa en una base temporal `restore_*` eliminándola al terminar, y escribirá el `.box` sin permitir sobrescrituras.
3. Confirma en consola el mensaje final en verde:
   `Respaldo cifrado exportado y verificado: ... restored restore_... 0 0 format=2 ... mode=PREPARACION gen=1 deferred=true ...`

## Paso 5 — Verificar en frío el archivo ya escrito en el destino externo

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-backup.ps1 -Action Verify -DestinationPath "<UNIDAD_EXTERNA>\lumaescommercial-prep-gen1.box"
```

1. Introduce la clave de `43` caracteres cuando el prompt privado la solicite.
2. Confirma la salida `Verificacion OK: restored restore_... deferred=true ... bytes=... mtime=...`.
3. Si utilizaste memoria USB, usa **Extracción segura de hardware** y guárdala físicamente aparte del equipo principal.
4. No compartas por chat ni el archivo `.box`, ni su clave de `43` caracteres, ni ningún secreto. Solo informa si la verificación devolvió `Verificacion OK`, el tamaño en bytes y el tipo de almacenamiento externo utilizado.
