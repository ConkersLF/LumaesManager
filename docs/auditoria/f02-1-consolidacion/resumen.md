# F02.1 · Propuesta de checkpoint local

11 de diciembre de 2026 · Lumaes Manager · rama main · base ebbbc3ef1140ea1875af774dd9f78e30f156c02a

**Decisión solicitada al propietario:** aprobar la selección de [archivos a versionar](archivos-a-versionar.md) y, por separado, los cambios propuestos de exclusión. R7 permanece abierto hasta que una revisión registrada pase la reconstrucción desde un checkout limpio.

| Situación antes de escribir este informe | Archivos |
|---|---:|
| Versionados sin cambios | 70 |
| Versionados modificados, todos propuestos | 20 |
| Nuevos existentes antes del informe | 171 |
| Nuevos propuestos entre esos 171 | 95 |
| Nuevos reservados fuera del checkpoint | 76 |
| Documentos F02.1 adicionales propuestos | 5 |
| Total previsto en el árbol candidato | 190 |

La revisión incluye los 90 archivos ya controlados y 100 altas. El conjunto pendiente de aprobación contiene 120 rutas con cambios o altas, sin contar una modificación futura de .gitignore. El ZIP de esta entrega se excluye además de los 76 anteriores. No se propone ningún borrado.

## Comparación con F02

Se consultaron el resumen, inventario, cambios, resultados, diagnóstico y pendientes de F02. De 131 entradas con huella, 130 coinciden byte por byte. Al retirar solo en memoria el apunte final de F02 de CHANGELOG.md se recuperó la huella restante. No se encontró deriva del código de ejecución. El inventario inicial de F02 tenía 20 modificaciones y 161 altas pendientes. Las diez altas adicionales son el lector compartido, su prueba, el guion de ciclos, seis informes F02 y su ZIP. La base Git no cambió.

Los resultados históricos de F02 son 53 pruebas, 79 escenarios, 300 ciclos y 1,200 trabajos. No se repitieron en esta revisión documental. El [plan](plan-checkpoint.md) define las puertas de aceptación. No se ejecutaron instalaciones, migraciones, servicios, pruebas con escritura, operaciones de red ni cambios de índice, commit o etiqueta. F03 sigue pendiente de autorización.

Consultar también [exclusiones](archivos-a-excluir.md) y [revisión local de seguridad](revision-seguridad.md).
