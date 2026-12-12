# Condiciones antes de cualquier uso real

1. Autorizar por separado la consolidación Git de F05 y F06. El entorno del propietario sigue sin actualizar. No llevar claves, cuentas, imágenes configuradas o volúmenes de ensayo a otro ambiente.
2. Verificar aprobación de DevCenter, identificación de aplicación, dominios, registro exacto, capacidades y permisos mínimos. Implementar por separado la continuación HTTPS con cookies host-only descrita en contrato-ui-v06.md. Bloqueo obligatorio antes del primer consentimiento real.
3. El proveedor conserva su estado en memoria. Su reinicio no prueba continuidad del emisor real. El laboratorio solo admite un vendedor sintético. Diseñar validadores y aislamiento multinegocio independientes antes de incorporar datos reales.
4. Exigir gestión externa de claves, recuperación ensayada, redacción de proxies y telemetría, alertas sobre intentos vencidos y revisión de retención, revocación y respaldos. Los permisos de infraestructura del host pueden revelar variables de los contenedores. Los secretos ficticios se generaron en archivos auxiliares fuera del repositorio. No distribuirlos.
5. Probar failover real, relojes, desconexión física de PostgreSQL, restauraciones y pérdida de WAL antes de prometer disponibilidad. Resolver incertidumbre con reautorización. No hay renovación comercial, llamadas de revocación remota ni avance a F07.
