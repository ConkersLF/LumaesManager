# Validación de Seller ID y aplicación (Sección 16)

## 1. Datos verificados en documentación y código

- **Aplicación:** Lumaes Manager
- **App ID comercial esperado (`oauth.cjs` / `common.cjs`):** `1932960715884204`
- **Redirect URI comercial:** `https://api.lumaes.store/auth/mercadolibre/callback`
- **Revocación previa:** Conservada como confirmada por el propietario en sesiones anteriores (sin evidencia posterior de nueva autorización).

## 2. Estado de verificación de vendedor (`NO EJECUTADA EN BASE VIVA`)

Al no iniciarse `lumaescommercial-postgres-1`, no se ejecutó la comparación viva entre `installation.seller` y los archivos cifrados del volumen `admin`. Cuando el propietario autorice arrancar PostgreSQL, se deberá validar localmente en memoria (sin imprimir el Seller ID completo ni enviarlo al chat) que `installation.seller` coincide con su cuenta de vendedor esperada y que no existen cambios en permisos aprobados ni llamadas API a Mercado Libre.
