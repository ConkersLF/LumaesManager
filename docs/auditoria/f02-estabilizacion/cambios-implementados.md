# Cambios implementados

| Ruta | Cambio F02 |
|---|---|
| apps/api/src/main.ts | Importación y sustitución de las dos lecturas en Diagnostics.job y SimulationInbox.result. Conserva controles de acceso, nombre de venta, rutas y formas de respuesta |
| apps/api/src/read-job.ts | Nuevo lector compartido, sin temporizadores ni efectos sobre la cola. Comprueba estado, identidad por nombre y timestamp para el id solicitado, presencia y finalización |
| apps/api/test/read-job.test.ts | Tres casos con barrera y uno de transición. Requiere Redis en testing |
| scripts/f02-cycles.mjs | Ensayo explícito de procesos, HTTP y ventas simuladas. Requiere contenedor desechable sin API escuchando en su loopback, marca F02_DISPOSABLE y perfil de simulación |
| docs/auditoria/f02-estabilizacion/ e intercambio | Informe e inventario con evidencias saneadas |
| CHANGELOG.md, docs/PROJECT_STATUS.md y docs/HANDOFF.md | Apunte de continuidad F02 añadido al final |

No se cambió el worker, los contratos de cola, las opciones de reintento, los tiempos de espera de las pruebas históricas, el esquema, las migraciones, la interfaz ni las entregas previas. Se mantuvo el trabajo local que ya existía en main.ts. El diff frente a HEAD también presenta cambios anteriores del propietario.

## Repetición de la barrera

En una copia aislada con la configuración del inventario, ejecutar dentro de api:

~~~sh
pnpm exec vitest run apps/api/test/read-job.test.ts
~~~

Para contrastar el fallo, sustituir exclusivamente en una copia temporal el cuerpo de readJob por el fragmento de diagnostico-bullmq.md y ejecutar los tres casos «lectura con barrera». Volver a la implementación final para las validaciones completas. La comparación inicial se hizo sobre la extracción de la lectura antigua antes de modificar el controlador del repositorio.
