# F12.6.1 · restauracion independiente

Destino vacío lumaaudit137, PostgreSQL 18 con roles de arranque compatibles y red privada. Se usó la misma imagen de aplicación que en 136. Se cotejaron los verificadores del respaldo, el SHA-256 en destino y el índice. pg_restore --single-transaction --exit-on-error finalizó correctamente sin omitir propietarios ni permisos.

Antes de servir tráfico se compararon las 49 tablas, incluidas las migraciones. Cada fila se serializó ordenadamente para comparar cantidad y MD5 del conjunto por tabla. SHA-256 del manifiesto coincidente en ambos servidores `6621DABD98BE9FEFAFAA35A8B04A439AC2E55A1E5DF7AB3B41AE162825E7739B`. Es una comprobación de igualdad, sin firma externa. Coincidieron 60 SalesOrder, 60 SalesLine, 1 BuyerReply, 17 PieceRevision, 2 PieceRequirement, 17 PieceAssessment y 57 WorkEvent.

Se recuperaron configuración y anillo en recursos nuevos. Tras validar la custodia se levantaron API y web privadas. scripts/audit-f12-recovered.cjs con F12_AUDIT=restore inició y cerró sesión, comprobó mensaje descifrado no vacío, composición común, de grupo e individual, dos liberaciones, unidades históricas, reposición y estado final. Resultado de la consulta real de recuperación con código 0. No se restauraron colas de Redis ni se probó continuidad multihost.

