# Pendientes y bloqueos conservados al cierre de F10.2B.3A

## 1. Acciones reservadas exclusivamente para F10.2B.3B (requieren autorización del propietario)

1. **Volumen `lumaescommercial_egresskey`:** durante verificación técnica se creó vacío (`0` bytes, `Labels: null`, `2026-12-17T23:42:51Z`). Por prohibición expresa de eliminar volúmenes en esta actividad no se ejecutó `docker volume rm lumaescommercial_egresskey`; antes de correr `AddEgress` en `F10.2B.3B`, deberá removerse ese volumen vacío o permitir que Compose lo cree con etiquetas del proyecto (`com.docker.compose.project=lumaescommercial`).
2. **Aprovisionamiento aditivo en vivo:** ejecutar `AddEgress` y `EgressUp` sobre `lumaescommercial`.
3. **Ingreso privado del `Client Secret` real:** ejecutar `InstallClientSecret` presencialmente por el propietario y recrear únicamente `api` (`--no-deps --force-recreate`).
4. **Primera autorización puntual OAuth real (`OpenAuthWindow` -> flujo web + MFA Mercado Libre -> confirmación -> `CloseAuthWindow`):** comprobar en vivo contrato exacto de `scope`, `expires_in` (`~21 600 s`) y `user_id`/`id` sobre `1932960715884204`.
5. **Respaldo cifrado externo post-OAuth:** generar y custodiar en `G:\Mi unidad\RespaldosLumaes\` el archivo `.box` v4 con la primera concesión en cuarentena (`held`).

## 2. Fuera de alcance hasta fases posteriores autorizadas

- **Renovación periódica (`grant_type=refresh_token`):** permanece bloqueada (`refresh_blocked`).
- **Lecturas comerciales (`/orders/*`, `/items/*`, `/shipments/*`, `/messages/*`, `/missed_feeds`):** permanecen bloqueadas (`route_denied`) y `market_disabled` se conserva en la base de testing.
- **`demo.lumaes.store`:** reservado sin resolución DNS activa.
- **`F13.3`:** pausada sin cambios.
- **Migración a VPS Ubuntu Server 24.04 (`4 vCPU`, `8 GB RAM`, `100 GB NVMe`):** diferida conforme a la decisión previa de operar temporalmente en Alternativa A (Windows + Docker Desktop).
