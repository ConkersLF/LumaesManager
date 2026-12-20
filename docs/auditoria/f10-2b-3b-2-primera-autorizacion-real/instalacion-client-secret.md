# F10.2B.3B.2 · Instalación privada del Client Secret (Bloque B)

## 1. Ejecución presencial por el propietario

El propietario ejecutó privadamente en Windows PowerShell 5.1:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action InstallClientSecret -ProjectName lumaescommercial
```

Introdujo el **Client Secret** real de la aplicación `1932960715884204` mediante la solicitud oculta (`Read-Host -AsSecureString`), obteniendo:

```text
Container lumaescommercial-provision-run-055c8a2d32ea Creating
Container lumaescommercial-provision-run-055c8a2d32ea Created
POSIX_OK OWNER_MATERIAL_OK BINDING_OK TLS_OK VAULT_OK
```

*(El secreto nunca fue solicitado, compartido ni registrado en chat, argumentos CLI o bitácoras).*

---

## 2. Verificación técnica (`VerifyClientSecret`)

Se ejecutó inmediatamente después:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action VerifyClientSecret -ProjectName lumaescommercial
```

- **Resultado previo a `AddEgress`:** **`CLIENT_SECRET_OK`**
- **Comprobación posterior a `EgressDown` (cierre final):** **`CLIENT_SECRET_OK`**
- **Aceptación remota verificada indirectamente:** Durante el canje puntual posterior, Mercado Libre respondió **`HTTP 200`** a `POST /oauth/token`, confirmando que el `Client Secret` instalado corresponde a la aplicación `1932960715884204`. *(Se conserva instalado en `/keys/api/client` de `lumaescommercial_apikey`; no sobrescribir ni repetir `Provision`).*
