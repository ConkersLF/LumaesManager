# F12.6.1 · proteccion entorno propietario

Se excluyeron lumaf12local, el bloque 134 y el puerto 3450 de todos los ensayos. Se observaron web, API, worker, PostgreSQL y Redis activos en ese proyecto. WireMock y OAuth ficticio ya estaban detenidos con 255. No existía ingreso HTTPS activo en 3450. No se intentó repararlo ni se garantizó disponibilidad del login habitual.

Se preservó la actividad original de lumaes-manager, lumaui102, Guacamole, su base, guacd y cloudflared. lumareg102 y las auditorías 132 y 133 permanecieron detenidas. No se modificaron DNS, túneles ni rem.lumaes.store. La comparación se limita a metadatos de Docker y destinos usados en los comandos. Se evitó abrir, calcular huellas o consultar las bases, claves e instrucciones privadas del propietario.

