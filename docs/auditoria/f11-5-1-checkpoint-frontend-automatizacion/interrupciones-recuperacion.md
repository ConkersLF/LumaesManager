# F11.5.1 · interrupciones recuperacion

Se cerró sesión con la vista de automatizaciones abierta y se actualizó la consulta. sendPage y decisionReview devolvieron 401 y dejó de mostrarse la venta. La revocación se verificó también en la suite. La consulta de un historial inexistente dio 404. Durante el corte del gate privado sendPage devolvió 403 y se ocultó la venta. Al restablecer el gate y detener la API del clon se obtuvo 503. Tras arrancarla y esperar salud, la misma sesión recuperó sendPage 200.

Se demoró sendPage 1,5 s y se navegó al catálogo antes de recibir respuesta. Se mantuvo la nueva vista. Se demoró la consulta de cambio de página de catálogo 700 ms. AbortController y respuestas obsoletas se comprobaron además en pruebas del cliente. No se observó polling en 2,5 s de reposo, observación acotada respaldada por revisión del componente. Se comprobó el vacío legítimo por período separado de las barreras de autorización. No se detuvo ningún servicio habitual.
