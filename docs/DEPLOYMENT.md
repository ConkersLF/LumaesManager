# Topología y recuperación previstas

La topología local ejecutable de F2 está en [operación](FASE_2.md). El puerto 8085 permanece reservado para F3. Los ambientes de staging y producción descritos aquí son futuros.
| Ambiente | Datos, canal y acceso |
|---|---|
| Development | Compose lumaes-manager en Windows/WSL 2, datos ficticios y WireMock. Loopback opcional 3000 web, 3001 API, 5434 PostgreSQL, 6380 Redis, 8085 WireMock. Worker privado |
| Testing | Recursos temporales independientes, credenciales sintéticas y sin egreso al proveedor; evitar colisiones con desarrollo |
| Staging | Despliegue y datos independientes; usuarios oficiales de prueba solo al disponer de autorización. Mezcla de credenciales de producción rechazada al inicio |
| Production | Ubuntu Server LTS futuro, Engine/Compose, procesos siempre activos con políticas de reinicio y comprobación de salud. Sin laboratorio |

En producción, Caddy propuesto termina HTTPS para gestion.lumaes.store y api.lumaes.store. El callback OAuth en /auth/mercadolibre/callback se distingue del receptor de notificaciones. Solo proxy expuesto; web y API en red de aplicación, API/worker acceden a datos por red privada. Únicamente el adaptador autorizado requiere egreso al canal. PostgreSQL y archivos privados en volúmenes persistentes separados; Redis con memoria sin expulsión y recuperación por outbox. Ningún cambio en DNS, túneles o rem.lumaes.store en esta etapa.

Antes de arrancar en cualquier fase futura verificar puertos, nombre de proyecto, volúmenes, imágenes fijadas, variables validadas y ausencia de colisiones. Readiness de API comprueba BD y capacidad de recepción; medir cola/Redis por separado para seguir recibiendo mientras BD pueda persistir. Heartbeat y retraso de trabajo para worker. Medir 401/403/429, intenciones inciertas, edad del evento pendiente y último backup válido. Alertar al operador por degradación sostenida o pérdida de almacenamiento.

Propuesta inicial a aprobar: RPO 24 h y RTO 4 h; contrastar pérdida tolerable durante venta activa. Si 24 h es excesivo, añadir archivado WAL y recuperación a un instante. Programar respaldo cifrado de BD, adjuntos coherentes con manifiesto, configuración saneada y custodia separada de claves; copia fuera del host únicamente con autorización. Ensayar restauración antes de producción y después de cambios de esquema: aislar destino, bloquear envíos, restaurar datos y adjuntos, contrastar conteos y hashes, recuperar trabajos, conciliar ventas e intenciones, medir tiempo y documentar pérdida efectiva. Reactivación manual.

Despliegue futuro: copia verificada → migración compatible hacia delante → actualizar API y worker → health y recorrido de lectura → habilitación explícita de tráfico/efectos. Para revertir usar imagen anterior solo si esquema compatible; de otro modo detener escrituras y usar plan probado de recuperación. El servidor, dominios y HTTPS son previstos.
