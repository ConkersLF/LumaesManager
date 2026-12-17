# F10.2B.2A · Arranque comercial seguro

El punto de entrada comercial es [server.cjs](file:///D:/Desarrollo/LumaesManager/infrastructure/commercial/server.cjs).

## Guardas obligatorias al inicio

1. **Entorno y modo cerrados:** exige `APP_ENV === 'commercial'` y `ML_MODE` exclusivamente en `['DESHABILITADO', 'PREPARACION']`.
2. **Rechazo de variables de pruebas o simulación:** falla inmediatamente (`exit 1`) si están definidas `FRONTEND_TEST`, `SIM_BASE_URL`, `SIM_KEY`, `F05_SECRET` o `F07_SECRET`.
3. **Verificación de configuración e instalación:** comprueba versión `1`, formato de `app` (`1932960715884204` si `lab=false`; `7007` si `lab=true`), `seller` numérico textual (`^[1-9]\d{0,19}$`), coherencia del rol (`web`, `api`, `receiver`, `proxy`) contra el archivo `config` montado en `/run/secrets`, y coincidencia exacta de fila única en `installation`.
4. **Verificación previa de dependencias:** `api` verifica existencia de `permissions` en PostgreSQL, validez de `client`, `pkce`, `vault_keys` y `PING` autenticado contra Redis antes de abrir el listener HTTPS.

## Comprobación negativa verificada

Se verificó que el proceso termina con código distinto de cero (`Commercial startup refused`) ante `APP_ENV=development`, `ML_MODE=AUTOMATIZACION`, `ML_MODE=MENSAJERIA`, `FRONTEND_TEST=private`, `SIM_BASE_URL=http://wiremock:8080`, secreto ausente, vacío, permisos `0444`, enlace simbólico o versión de esquema `2`.
