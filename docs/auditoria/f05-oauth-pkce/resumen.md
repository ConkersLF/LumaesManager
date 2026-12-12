# F05 · OAuth Authorization Code con PKCE S256

12 de diciembre de 2026. Implementación verificada sobre checkpoint-f04-seguridad, SHA 9557e09b597b6fd5483e67db65754cfa0433718f. Exclusiva de testing con proveedor ficticio y ML_MODE=disabled. La aplicación real sigue deshabilitada. Su aprobación en DevCenter no ha sido comprobada.

La sesión administrativa Strict se conserva. Un GET desde el proveedor prepara una continuación local. El POST exige la sesión original y consume state atómicamente. El servidor intercambia el código una sola vez y descarta el grant validado. Ninguna cuenta comercial queda vinculada.

Pasaron instalación congelada, build, Prisma, seis migraciones, seed, typecheck, lint, 156 pruebas, los 79 escenarios anteriores y Chromium entre dos sitios. Los servicios de ensayo se detuvieron. Se conservan los recursos de prueba separados del entorno habitual. No hubo cambios de esquema, rediseño, commit, etiqueta ni operación comercial.

Consultar [arquitectura y fuentes](arquitectura-oauth.md), [secuencia](flujo-authorization-code.md), [PKCE y state](politicas-pkce-state.md), [amenazas](seguridad-callback.md), [contrato futuro](contrato-custodia-tokens.md), [configuración](configuracion-ambientes.md), [archivos](cambios-implementados.md), [pruebas](resultados-pruebas.md) y [pendientes](pendientes.md).
