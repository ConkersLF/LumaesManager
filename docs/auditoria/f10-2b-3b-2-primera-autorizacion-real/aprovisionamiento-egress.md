# F10.2B.3B.2 · Aprovisionamiento aditivo de Egress (Bloque C)

Ejecutado tras recibir `CLIENT_SECRET_OK`, verificar `PG_HASH_MATCH=True` (`a28914ef...035bc4`) y confirmar la autorización expresa del propietario.

---

## 1. Comandos y resultados observados

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action AddEgress -ProjectName lumaescommercial
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\commercial-provision.ps1 -Action VerifyEgress -ProjectName lumaescommercial
```

- `AddEgress`:
  - Emitió la advertencia prevista sobre el volumen preexistente vacío sin etiquetas:
    `volume "lumaescommercial_egresskey" already exists but was not created by Docker Compose. Use external: true to use an existing volume`
  - Generó material mTLS y credenciales del rol mediador: **`EGRESS_PROVISIONED_OK`**
  - Reconcilió salud de PostgreSQL sin recrear ni reiniciar el contenedor (`lumaescommercial-postgres-1` `Running` -> `Healthy`) y aplicó guardas SQL: **`UPGRADE_V3_OK`**
  - Validación de permisos: **`EGRESS_FILES_OK`**
- `VerifyEgress`:
  - **`EGRESS_FILES_OK`** (tanto inmediatamente después de `AddEgress` como tras el cierre final `EgressDown`).

---

## 2. Verificación SQL aditiva (`READ ONLY`) y continuidad de servicios

- Consulta en `public`:
  `{"aw":{"aw":"auth_windows","aa":"api_audit"},"fn":{"proname":"consume_egress_call","prosecdef":true},"role":{"rolname":"egress_mediator"}}`
- Continuidad de los 5 servicios base tras `AddEgress`: `postgres`, `redis`, `receiver`, `proxy` y `connector` mantuvieron exactamente los mismos `Id` y `StartedAt`.
