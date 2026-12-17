# F12.6.1 · respaldo sintetico

Se detuvo el BAT 136 y se comprobó que no quedaban contenedores activos de ese prefijo. Se inició solo su PostgreSQL y se comprobó disponibilidad con pg_isready. El respaldo pg_dump -Fc de lumaes_test pasó pg_restore -l. Se registraron hashes SHA-256 privados del archivo y los acompañantes. Se volvió a detener PostgreSQL.

La copia privada de recuperación en la instalación de auditoría incluye perfil, f115, binding, gate, cuenta sintética, configuración compatible y sello. El anillo se copió por separado a lumakeybackup136 desde el volumen de prueba montado en lectura, sin red, con creación exclusiva, propietario 1000 y modo 0400. Se preservaron el selector activo, la clave de contenido v1, alias e integridad. Se verificó el sello antes y después del traslado. Nunca se exportaron al informe valores de claves ni su huella individual.

El dump por sí solo es insuficiente. Esta separación lógica en un host no proporciona redundancia externa ni una política comercial de custodia.

