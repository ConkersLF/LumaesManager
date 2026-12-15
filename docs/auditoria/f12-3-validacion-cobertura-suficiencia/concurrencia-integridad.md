# F12.3 · concurrencia integridad

La sesión y la conexión se revalidan bajo el bloqueo transaccional de ámbito de catalog. La venta queda bloqueada FOR SHARE en pieces.ts. La escritura comercial de F09 debe actualizar la cabecera antes de las líneas. Las operaciones de catálogo, requisitos, recepción e instrucciones de ese ámbito comparten la serialización. La configuración se escribe con versión esperada y la evaluación con fingerprint esperado.

En T dos solicitudes simultáneas equivalentes produjeron una sola evaluación. En U se alternó el orden de lanzamiento de dos promesas por ciclo sin esperas artificiales. En la suite final se solicitaron 100 registros frente a 100 ediciones. Se persistieron 50 evaluaciones antes de la edición correspondiente. Las 50 quedaron históricas al confirmar el cambio. Los otros 50 intentos devolvieron conflicto 409. Se verificaron las 101 revisiones incluida la inicial, sin pérdidas, sin resultados incorrectamente vigentes observados y sin operaciones comerciales externas.

Son dos participantes con la misma sesión sintética. En la primera ejecución se observaron 51 registros y 49 conflictos. El reparto depende del orden efectivo de ejecución. Las aserciones comprueban la revisión visible y la ausencia de un dictamen vigente sustituido en cada ciclo, sin imponer un reparto artificial. No se extrapola garantía absoluta.

