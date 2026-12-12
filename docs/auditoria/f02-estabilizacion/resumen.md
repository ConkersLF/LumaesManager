# F02 · Estabilización y reproducibilidad

11 de diciembre de 2026 · Lumaes Manager

**R1 reproducido y corregido para las dos consultas examinadas.** La suite inicial confirmó el fallo histórico de intentos. Una barrera con Redis y BullMQ demostró la misma lectura obsoleta en el resultado de venta. Las dos rutas ahora comparten una lectura que vuelve a cargar y comprueba el estado antes de publicar datos terminales.

**R7 verificado sobre una copia del árbol local.** La construcción, las cinco migraciones desde cero, la instalación congelada, los tipos y el linter pasaron. La ejecución final aprobó 53/53 pruebas, 79/79 escenarios y 300 ciclos con 1,200 trabajos. La revisión aún depende de archivos sin seguimiento. No se creó un commit.

La copia de pruebas usó recursos propios y ningún puerto público. Se retiraron sus servicios y volúmenes. Sin cambios de frontend, esquema, servicios habituales o integración real. F03 no iniciada.

- [Inventario y reproducción](inventario-repositorio.md)
- [Diagnóstico de la carrera](diagnostico-bullmq.md)
- [Cambios implementados](cambios-implementados.md)
- [Resultados y cobertura](resultados-pruebas.md)
- [Pendientes](pendientes.md)
