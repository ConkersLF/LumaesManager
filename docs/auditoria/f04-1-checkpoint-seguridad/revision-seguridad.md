# Revisión local del contenido

## Alcance y decisión

Se inspeccionaron las 221 rutas del candidato, incluidos 73 cambios respecto a F02. Se revisaron exclusiones, nombres, coincidencias con valores privados locales disponibles sin volcarlos, patrones de tokens, claves privadas, cookies, credenciales literales, hashes y correos. No se identificaron credenciales reales ni datos reales de compradores en el candidato. No se enviaron archivos a analizadores externos.

- init.sql toma contraseñas por variables de psql. Las pruebas de política usan destinos y credenciales sintéticos. Se descartaron estas coincidencias como secretos reales. Los nombres de campos, formatos de derivación, cookies de prueba inválidas y ejemplos de configuración no otorgan acceso.
- El aprovisionamiento exige confirmación del destino. El código de prueba crea identidades con datos ficticios y utiliza el login F04. El seed de la base secundaria dejó disponible la creación del primer propietario. Sin alta de administrador del operador.
- Se conservaron .gitignore y las protecciones de contexto Docker. El único archivo de ambiente versionado es la plantilla raíz. No entraron configuraciones privadas Docker, claves, bases, dumps ni archivos de intercambio. Las cinco referencias de entrada y seis guías PNG ya pertenecían a F02. No cambiaron. No se añadieron binarios.
- La protección de las capturas de auditoría en esta revisión depende de la selección literal. Siguen visibles como archivos sin seguimiento. Evitar preparación global. Si se amplían las entregas, considerar /docs/auditoria/*/capturas/ en una revisión posterior.
- Las credenciales aleatorias de laboratorio se generaron fuera del clon y del repositorio, en archivos locales de prueba. Mantener privado el directorio auxiliar. El ZIP excluye archivos de ambiente, salidas crudas, imágenes, datos de sesión y código ejecutable.

## Límites

La detección por patrones y el cotejo por huella no garantizan ausencia de datos ocultos en binarios o de secretos con formatos desconocidos. No se auditó cada objeto histórico ni se certificó producción. La descarga de paquetes para las construcciones se limita al proceso de construcción. El navegador restringió sus solicitudes al origen web interno.
