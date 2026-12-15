# F12.6 · handoff ui v15 bandeja personalizaciones

POST /api/admin/catalog desde el mismo origen con sesión OWNER. Enviar BoardQuery y consumir BoardResponse. Ejemplo de búsqueda de incidencias activas

```json
{"op":"personalizationBoard","filters":{"status":"paid","incident":true,"production":"INCIDENT","item":"MLM101","sku":"BAMBU-1"},"sort":"desc","page":1,"size":20}
```

Extracto esperado en el perfil f12

```json
{"total":1,"rows":[{"sale":"86010","category":"INCIDENT","inProduction":true,"incidents":1}],"indicators":{"withIncident":1,"incidents":1}}
```

Al abrir pedir sin filters. Mostrar indicators globales independientes de rows. Reiniciar page al añadir filtros. Usar mexicoMidnight para límites civiles y respetar null como desconocido. Página máxima de 50 filas. Ante total 0 ofrecer limpiar filtros. Si rows vacío y total positivo volver a página válida. Ver filtros-paginacion.md, estados-proyeccion.md e indicadores-globales.md para el catálogo completo y la precedencia.

Navegar por sale string. WAITING, PARTIAL, INCOMPLETE, UNKNOWN y REVIEW conducen a pieceList y assessmentPreview. READY y APPROVED requieren workStatus y workMessages. Para el resto de producción consultar workStatus y workReleases. Mantener visibles status, physical, effective y reasons incluso al suspender. STANDARD no aporta piezas. CANCELLED sólo consulta. Nunca emitir escrituras al abrir. Ver seguridad-bff.md para errores. No hay búsqueda de comprador, contenido privado, paginación congelada entre peticiones ni autorización derivada de category.
