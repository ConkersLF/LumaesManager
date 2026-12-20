# Pendientes tras F10.2B.2B.2

## 1. Estado de cierre de F10.2B.2B.2

- [x] **Respaldo comercial cifrado real generado y verificado**: `lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
- [x] **Almacenamiento externo confirmado**: copiado en `G:\Mi unidad\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` (`1595` bytes).
- [x] **Custodia separada cumplida**: `KeyLumaesManager.txt` retirado de `G:\Mi unidad\RespaldosLumaes\`, ausente en Papelera de Windows y confirmado eliminado de la Papelera de Google Drive.
- [ ] *(Opcional recomendado)* Ejecutar `-Action Verify` directamente contra el `.box` en `G:\Mi unidad\RespaldosLumaes\` si se desea revalidar tras la sincronización de DriveFS.

**Próxima etapa en curso bajo `F10.2B.2B`**: completar Cloudflare Zero Trust Access + MFA en `manager.lumaes.store`, Bypass Caché y WAF Rate Limit (túnel `lumaes-commercial` y CNAME `manager`/`api` ya provisionados), antes de autorizar `TunnelUp` y pruebas externas en PC/móvil (`F10.2B.3` y `F13.3` permanecen pausadas).

## 2. Deuda técnica menor / observaciones heredadas no bloqueantes para el respaldo

- El clúster de ensayo `lumb2aprivate-postgres-1` conserva `5` bases `restore_*` heredadas de pruebas previas a la corrección del `DROP DATABASE IF EXISTS` en `admin.cjs` (`lumaescommercial-postgres-1` está limpio y jamás recibió pruebas ni tiene bases `restore_*`).
- Los scripts históricos de laboratorio `scripts/audit-f12.ps1` y `scripts/frontend-testing.ps1` siguen requiriendo PowerShell 7 (`pwsh.exe`) por las llamadas `--format '{{index ... "..."}}'` y `# PowerShell 7`; no afecta a los scripts comerciales `scripts/commercial-*.ps1`, que operan nativamente en Windows PowerShell 5.1.
- Si alguien invoca directamente `pnpm exec vitest run` sin usar `pnpm test` ni `scripts/frontend-testing.ps1`, Vitest intentará recolectar `infrastructure/commercial/verify-provision.test.cjs` (diseñada exclusivamente para `--tmpfs` con `SYNTHETIC_POSIX=1`). Por diseño, no se agregó `vitest.config.mjs` en la raíz porque Vite 8 intenta escribir un archivo temporal junto a la configuración dentro de `/workspace` (donde `USER node` no tiene permiso de escritura en `lumaaudit*`).

## 3. Actividades explícitamente pausadas / fuera de alcance hasta nueva autorización

- **F10.2B.2B (publicación Cloudflare / DNS / validación externa)**: espera confirmación del respaldo externo y ejecución presencial del túnel `lumaes-commercial` y `powercfg`.
- **F10.2B.3 (entrada privada de `Client Secret` y OAuth comercial real)**.
- **F13.3 (activación comercial autónoma)** y cualquier eliminación de `market_disabled`.
