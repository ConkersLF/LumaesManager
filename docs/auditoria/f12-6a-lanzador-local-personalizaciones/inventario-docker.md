# F12.6A · inventario docker

Se verificó al inicio que los siete servicios de lumaaudit132 estaban detenidos y se conservaron sus volúmenes engraving, testpg y testredis. Seguían detenidos al cierre. El proyecto habitual lumaes-manager y lumaui102 tenían algunos servicios activos y otros detenidos. lumareg102 estaba detenido. No se intervinieron esas composiciones, el respaldo .local/lumaui102/backup-pre-f115.dump, Guacamole, su base, guacd, DNS o rem.lumaes.store.

|Proyecto|Uso y estado al cierre|
|---|---|
|lumaf12local|PostgreSQL, Redis, WireMock, OAuth ficticio, API, worker y web activos. Entrada lumaf12local-edge activa sólo en 127.0.0.1:3450|
|lumaaudit133|Regresión desechable, siete servicios detenidos por stop, volúmenes conservados|
|lumaaudit132|Auditoría anterior intacta y detenida|

Los recursos persistentes son lumaf12local_testpg, lumaf12local_testredis y lumaf12local_engraving. Redes private, backend y simulator internas. La red edge sólo sirve al contenedor de entrada. Se conservan los datos en .local/lumaf12local y en los volúmenes. En ambas auditorías web, API y WireMock quedaron con código 143, los otros cuatro con 0 y ningún OOM. No hubo limpieza global.

