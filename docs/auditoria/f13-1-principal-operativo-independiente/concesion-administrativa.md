# F13.1 · concesion administrativa

El BFF conserva el control de origen y tamaño del catálogo. AdminAuth exige sesión efectiva. La transacción vuelve a comprobar digest, vigencia, revocación, negocio, usuario activo y OWNER antes del cambio. El servidor selecciona el binding sintético fijo y verifica generación, permisos y época. No se aceptan vendedor, claves, versión de conexión ni negocio propuestos por el cliente.

Registrar, conceder y revocar requieren expected. Una revisión desactualizada devuelve 409 y exige consultar de nuevo. Conceder exige entre 1 y 60 minutos y PRIVATE_REVIEW. Revocar usa OWNER_STOP y sigue disponible aunque el gate esté cerrado. No se generan concesiones al migrar.

