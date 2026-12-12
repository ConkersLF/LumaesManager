# F06.1 · Checkpoint local cerrado

Se verificó la etiqueta anotada checkpoint-f06-integracion-oauth sobre 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88. La aclaración autoriza state dentro de la URL de inicio y su recepción en el callback. Los ensayos específicos pasaron en ambos perfiles, sin modificar la aplicación. Se reutilizaron los resultados anteriores de la misma revisión. Véase [resolución y evidencias](resolucion-criterio-oauth.md).

## Registro histórico anterior a la aclaración


Se consolidaron 44 archivos de F05 y F06 en el commit local 5ef8c0ae0d7a9f035ba8a3f825181f3d02397f88 sobre 9557e09b597b6fd5483e67db65754cfa0433718f. Las etiquetas anotadas F02 y F04 permanecen intactas. No se creó checkpoint-f06-integracion-oauth.

El clon independiente pasó instalación congelada, build sin caché, Prisma, migraciones desde cero y actualización 6 a 7, seed, typecheck, lint, 190 pruebas, 79 escenarios, Chromium, 100 ciclos de renovación y 300 ciclos BullMQ con 1200 trabajos. Los dos proyectos quedaron detenidos y sus datos aislados se conservaron.

El control adicional de contrato detectó state dentro de la URL devuelta por POST /auth/mercadolibre/start en ambos perfiles. Los resúmenes de conexión mantuvieron commercial falso. Se respetaron el flujo de correlación y la prohibición de cambiar lógica. Revisar [contrato UI v06](handoff-ui-v06.md) y [decisión pendiente](pendientes.md) antes de etiquetar.

No se activaron servicios comerciales ni se modificó la instalación habitual. Los informes y el ZIP son posteriores al commit.
