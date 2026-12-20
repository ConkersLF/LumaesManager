# Inventario de destinos disponibles y política de almacenamiento externo

## 1. Inventario no destructivo de unidades y discos del equipo

Inspección ejecutada directamente con `Get-Disk` y `Get-Volume`:

| Disco / Unidad | Modelo / Etiqueta | Tipo de bus | Sistema de archivos | Capacidad total | Espacio libre | ¿Apto como respaldo externo independiente? |
|---|---|---|---|---|---|---|
| Disk 1 / `C:\` | ADATA FALCON (NVMe) | Fijo interno | NTFS | `475.76 GB` | `211.9 GB` | **No** (disco de sistema / WSL2 / Docker Desktop) |
| Disk 0 / `D:\` | HGST HTS541010A9E680 (SATA) | Fijo interno | NTFS | `931.41 GB` | `892.1 GB` | **No como destino definitivo** (mismo equipo físico; comparte riesgo eléctrico, robo o ransomware locales) |
| Unidades USB / extraíbles | — | Ninguna detectada | — | — | — | **Pendiente / opcional** |
| Unidad nube montada (`G:\Mi unidad`) | Google Drive | Virtual / nube | Google DriveFS | — | — | **Sí (almacenamiento remoto)**; contiene únicamente `lumaescommercial-prep-20261217-155000.box` (`1595` B), con `KeyLumaesManager.txt` retirado de Drive y de la Papelera |

## 2. Opciones de destino para el primer respaldo comercial

### Opción A (Preferente): Memoria USB dedicada o disco externo USB cifrado (BitLocker / VeraCrypt)
- **Ventaja**: Aislamiento físico inmediato del equipo anfitrión una vez desconectada; protección doble si el volumen externo además usa cifrado propio (BitLocker To Go).
- **Uso con `commercial-backup.ps1`**: Una vez montada en letra dedicada (ej. `E:\RespaldosLumaes\...`) o carpeta segura, ejecutar `Backup` y desmontar/retirar el dispositivo.
- **Custodia de clave**: Guardar la clave de `43` caracteres en gestor de contraseñas separado o medio distinto a la unidad USB que contiene el `.box`.

### Opción B: Almacenamiento remoto autorizado y cifrado
- **Condición**: Subir únicamente el archivo `.box` ya cifrado con `AES-256-GCM` y mantener la clave de `43` caracteres en otro proveedor o gestor local/físico distinto (regla de conocimiento dividido).
- **Nota**: No subir ningún archivo automáticamente sin autorización expresa del propietario; el agente dejó cero copias en servicios remotos.

### Opción C: Copia local provisional en ruta externa al repositorio (p. ej. `D:\RespaldosLumaes\...`)
- **Uso**: Sirve únicamente como verificación previa local inmediata mientras se conecta una unidad USB o se transfiere a nube cifrada.
- **Limitación explícita**: Guardar un `.box` dentro de `D:\` o `C:\` **no constituye un respaldo externo ante pérdida del servidor** y no satisface el criterio final de F10.2B.2B.2 hasta copiarse fuera del equipo físico y comprobarse con `Verify`.

## 3. Reglas activas de protección en `scripts/commercial-backup.ps1`

- Rechaza cualquier ruta dentro de `D:\Desarrollo\LumaesManager`.
- Permite únicamente rutas absolutas completas enraizadas en unidad o recurso existente.
- Comprueba permisos de escritura antes de pedir la clave (`Test-WritableDestination`).
- Verifica espacio libre disponible (`AvailableFreeSpace`) y prohíbe sobrescritura (`FileMode::CreateNew`).
