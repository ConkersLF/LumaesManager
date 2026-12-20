# Pendientes posteriores al checkpoint `checkpoint-f10-2b-prepublicacion-comercial`

## 1. Pendiente de control de versiones (solo propietario)

- Decidir si se envía al repositorio remoto (`git push origin main` y `git push origin checkpoint-f10-2b-prepublicacion-comercial`).
- Mantener sin cambios las 10 etiquetas anteriores, las `18` migraciones Prisma y las extensiones `f131.sql`/`f132.sql`.

## 2. Pendiente exclusivo del propietario para concluir `F10.2B.2B`

Ver secuencia exacta en [guia-propietario.md](file:///D:/Desarrollo/LumaesManager/docs/auditoria/f10-2b-2b-publicacion-controlada/guia-propietario.md):
1. Revisar/desactivar tiempos de suspensión AC en Windows (`powercfg` actualmente en `3 horas`).
2. Ejecutar `.\scripts\commercial-provision.ps1 -Action Provision` (`Client Secret` diferido `[S]`).
3. Generar llave independiente y exportar primer respaldo cifrado fuera del repo con `.\scripts\commercial-backup.ps1`.
4. Arrancar en cerrado (`Up` + `VerifyClosed`) antes de configurar el túnel.
5. Crear túnel Cloudflare `lumaes-commercial`, importar JSON (`InstallTunnelJson`), configurar CNAME `manager`/`api`, Access + MFA + Bypass rutas API + Rate Limit WAF y habilitar `-Action TunnelUp` cuando autorice la ventana pública.
6. Completar las comprobaciones públicas y móviles en `ML_MODE=PREPARACION`.

## 3. Fases bloqueadas hasta autorización posterior

- **F10.2B.3** (incorporación de `Client Secret` real mediante `InstallClientSecret`, topología del contenedor `egress` y autorización puntual en cuarentena).
- **F13.3** y reactivación/adaptación comercial de `MarketConnection` (`market_disabled` conservado).
