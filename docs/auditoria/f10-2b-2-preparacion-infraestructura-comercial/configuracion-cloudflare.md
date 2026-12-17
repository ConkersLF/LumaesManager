# F10.2B.2 · Cloudflare, intervención futura del propietario

1. Revisar zona, registros actuales, rutas en Zero Trust, Access y reglas globales. Registrar estado anterior saneado. Si existe conflicto, detenerse.
2. Tras autorización, crear un túnel nuevo y conector exclusivo sin reutilizar credencial, red ni proceso de rem. Entregar su credencial como archivo privado. Última regla de ingreso HTTP 404.
3. Proteger manager con Access, MFA y lista de propietarios antes de asignar DNS. Configurar host hacia el proxy comercial TLS con nombre de origen validado. Mantener autenticación de la aplicación.
4. En api aceptar únicamente GET del callback y POST del webhook por host y ruta exactos. Sin desafío interactivo, transformación de query ni caché. Denegar el resto también en origen. Desactivar captura de datos sensibles. Ajustar límites contra ráfagas sin bloquear reintentos normales.
5. Solo después de validar el receptor, asociar cada hostname autorizado al nuevo túnel desde Cloudflare. Verificar registros generados, sin duplicar CNAME. demo requiere contenido estático aprobado y origen separado. No asociar rem.
6. Comprobar TLS y negativas externas sin parámetros secretos. Revertir solo rutas y registros nuevos tras STOP y conservar evidencia. No se ejecutó ningún paso de publicación.
