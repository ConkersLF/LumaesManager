# F11.5.1 · regresion bff

POST /api/admin/catalog permaneció limitado a operaciones explícitas de testing. La sesión, el rol del negocio, la vinculación, los permisos y la generación se resuelven en servidor. Se conservaron origen, CSRF, límite 4096 bytes y respuestas source=contract, commercial=false y automationAllowed=false. Los tests de contrato rechazaron banderas incorrectas y referencias ajenas, así como respuestas mal formadas y fechas inválidas. Las pruebas administrativas cubren sesión revocada y separación por ámbito.

En Chromium se observaron 400 al inyectar vendedor o generación, 401 después de logout, 403 con cabecera de identidad y con el corte, 404 para historial inexistente, 409 por edición obsoleta, 413 por exceso de tamaño y 503 ante API detenida. Se conservó el texto de identificadores externos grandes. Los casos unitarios de errores complementan las respuestas reales.
