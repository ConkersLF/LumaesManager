# Mecanismo criptográfico y garantías del respaldo

## 1. Algoritmo y construcción de envolvente (`infrastructure/commercial/common.cjs`)

- **Cifrado autenticado**: `AES-256-GCM` mediante `node:crypto` (`createCipheriv('aes-256-gcm', ...)`) con clave simétrica de `256` bits (`32` bytes codificados en `base64url` estricto sin relleno: regex `^[\w-]{43}$` y verificación de longitud/canonización no nula).
- **Nonce / IV**: `12` bytes (`96` bits) aleatorios CSPRNG (`crypto.randomBytes(12)`) generados por cada operación de sellado.
- **Autenticación (AAD + Tag)**:
  - Etiqueta GCM de `16` bytes (`128` bits).
  - Datos Autenticados Adicionales (`AAD`) fijos: `'commercial-backup-v1'`, impidiendo sustituir contexto o descifrar sin coincidencia exacta.
- **Formato serializado**: `v1.<iv_base64url>.<ciphertext_base64url>.<authTag_base64url>` (solo caracteres ASCII seguros).
- **Material interno (`vault_keys`)**: dentro de la envolvente sellada, cada token en cuarentena (`flows.tokens`) conserva su propio cifrado `AES-256-GCM` por registro con envolvente versionada `v2.<kid>.<iv>.<body>.<tag>` y `AAD = [id, seller, app, lab, callback, generation].join('|') + state + '|' + kid`, protegido por su clave correspondiente en el llavero `vault_keys`.

## 2. Propiedades de seguridad verificadas

| Propiedad | Mecanismo efectivo | Evidencia comprobada |
|---|---|---|
| **Independencia clave / respaldo** | `GenerateKey` genera clave efímera en memoria por stdout y ordena custodiarla fuera del `.box` | `TEST_GENERATE_KEY_DISTINCT_43_OK` (`2` ejecuciones distintas de `43` chars base64url) |
| **Autenticidad e integridad** | Fallo inmediato de `open()` ante clave errónea, alteración de payload o truncado | `TEST_NEGATIVE_OK=wrong_key`, `TEST_NEGATIVE_OK=tampered_box`, `TEST_NEGATIVE_OK=truncated_box` |
| **Verificación de vínculo criptográfico** | Validación cruzada de `installation.marker == ringMarker(vault_keys, pkce, installation.id)` (o legado v1) antes de aceptar restauración | Controlado en `admin.cjs` y `provision.cjs restore`; fallo probado en `verify-provision.test.cjs` (`PASS marker`) |
| **No sobrescritura de archivos ni claves** | `[System.IO.FileMode]::CreateNew` en `commercial-backup.ps1`; `VerifyProvision` prohíbe re-ejecutar `Provision` | `TEST_NO_OVERWRITE_AND_HASH_UNCHANGED_OK` |
| **Cero secretos en CLI/repositorio/temporales** | Lectura exclusiva por `Read-Host -AsSecureString` + stdin JSON con `ZeroFreeBSTR`; bloqueo de rutas dentro de `D:\Desarrollo\LumaesManager`; limpieza automática de sonda preflight | Comprobaciones en `commercial-environment.test.ts` y limpieza de `.lumaes-write-probe-*` |
| **Compatibilidad de versiones de esquema** | Validación contra checksums reconocidos (`CURRENT_CHECKSUM`, `KNOWN_V1_GUARDED`, `KNOWN_V2_GUARDED`, `KNOWN_V3_GUARDED`, `schema+guard+guardV2`) | Verificado en `admin.cjs` y `b2b2rec` (`format=2 schema=37Uij2VTEub9`) |
