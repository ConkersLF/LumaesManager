# F10.2B.3B.2 · Cierre normal de autorización y detención de Egress (Bloques I y J)

## 1. Conservación previa de evidencia

Antes de ejecutar `CloseAuthWindow` y antes de `EgressDown`:
- Se inspeccionaron `docker logs lumaescommercial-egress-1 --timestamps` y `docker logs lumaescommercial-api-1 --tail 100 --timestamps` (sin salidas de error ni fuga de secretos).
- Se registró el estado `READ ONLY` completo de `public.flows`, `public.auth_windows` y `public.api_audit`.

---

## 2. Cierre normal (`CloseAuthWindow`, Bloque I)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action CloseAuthWindow -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
```

- **Salida observada:**
  `{"mode":"PREPARACION","generation":1,"stopped":false,"heldFlows":0}`
  `Ventana puntual cerrada normalmente (PREPARACION restaurada conservando tokens en cuarentena y sin incrementar generation).`
  `Cero puertos publicados y ML_MODE=PREPARACION verificados.`
- No se utilizó `EmergencyStop`; se conservó `generation = 1`, `/keys/api/client` y `lumaescommercial_egresskey`.

---

## 3. Detención de Egress (`EgressDown`, Bloque J)

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action EgressDown -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action VerifyClosed -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-control.ps1 -Action Status -ProjectName lumaescommercial
```

- `lumaescommercial-egress-1` detenido y removido (`Mediador de egreso pausado conservando custodia y base PostgreSQL intactas`).
- Volúmenes `lumaescommercial_egresskey` y `lumaescommercial_apikey` conservados intactos (`VerifyEgress` = `EGRESS_FILES_OK`, `VerifyClientSecret` = `CLIENT_SECRET_OK`).
- `VerifyClosed` y `Status` confirmaron `0` puertos publicados y todos los servicios restantes saludables en `PREPARACION` / `INFRA_INTERNA`.
