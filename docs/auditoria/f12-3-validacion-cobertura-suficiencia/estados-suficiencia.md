# F12.3 · estados suficiencia

Prioridad del cálculo desde el primer motivo aplicable

1. CANCELLED por cancelación.
2. STALE por revisión o línea sustituida.
3. CONFLICT por exclusión configurada.
4. MANUAL_REVIEW por incertidumbre, procedencia, custodia, clasificación o requisitos.
5. NOT_REQUIRED cuando no hay unidades elegibles ni impedimentos.
6. UNASSIGNED o PARTIAL_COVERAGE según la cobertura.
7. FILE_PENDING por una referencia pendiente.
8. INCOMPLETE si aún faltan campos.
9. SUFFICIENT si no quedan motivos.

Los códigos simultáneos se conservan en reasons. assessmentCurrent también devuelve status UNASSESSED si nunca se registró un resultado o STALE si el historial no coincide. summary.state refleja el recálculo. Ninguno autoriza producción.

