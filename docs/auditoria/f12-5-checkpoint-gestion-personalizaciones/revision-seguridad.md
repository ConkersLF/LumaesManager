# F12.5 · revision seguridad

Alcance local. Se revisaron nombres, diffs y contenido de los 136 archivos incorporados, incluidos los cuatro SQL, scripts, contratos y documentación. Se repitió el escaneo sobre los archivos del clon. Se buscaron claves PEM privadas, prefijos de tokens, Bearer, valores literales de credenciales y cookies, cadenas de longitud compatible con claves binarias, correos y bytes nulos. Cero archivos señalados en el conjunto. La única plantilla de entorno rastreada es .env.example. Sin .local, archivos privados, bases, respaldos, ZIP ni material de custodia en la selección.

Se verificó generación de material sintético por el arnés de testing, rutas locales, no-store y códigos cerrados. Las pruebas no imprimen contenido descifrado. El paquete incluye informes de resultados agregados y nombres de archivos. No incluye scripts, trazas completas, capturas ni claves. Se conservaron intactos los respaldos y perfiles del propietario.

La revisión por patrones y contexto no demuestra ausencia universal de secretos. No se analizó el contenido privado excluido ni se envió el repositorio a analizadores externos. El historial previo queda sin reescritura.

