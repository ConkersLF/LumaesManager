# F12.6 · handoff ui v18 seguimiento produccion

POST /api/admin/catalog. Leer workStatus y workUnits, paginar por line, mostrar state registrado, effective, attempt e incidents. La revisión está en lines.instructions. Para obtener un grupo, localizar la revisión en pieceHistory por id, abrir pieceRead de esa versión bajo autorización y seleccionar sus límites inclusivos. Para las series usar workReleases y después

```json
{"op":"releaseUnits","sale":"86016","release":"00000000-0000-4000-8000-000000000004","line":"00000000-0000-4000-8000-000000000005","from":2,"to":7,"size":3,"page":1}
```

Reemplazar ambos UUID con los de la misma entrada. Mostrar physical del intervalo y last, lastAt, verified y effective de cada fila. Consultar stops y workHistory para el motivo. Esta vista es siempre de lectura. En 86016 las verificaciones antiguas no se transfieren. En 86011 el grabado queda registrado y el trabajo suspendido.

En el panel vigente confirmar cada lote con expected, fingerprint y request nuevos según idempotencia-conflictos.md. Probar START en 86014, ENGRAVE en 86009, INCIDENT y REPLACE en 86010, VERIFY o FAIL en las piezas grabadas de 86015. No incrementar la cantidad vendida por reposición. FINISH sólo tras verificar todas. 86012 ya está cerrada. Ver contrato-seguimiento-produccion.md y correcciones-reinicio-integral.md. Quedan excluidas la recuperación selectiva y la operación física de máquinas.
