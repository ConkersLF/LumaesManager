# F12.6A · validacion windows navegador

Microsoft Edge 159.0.4402.55 en Windows, automatizado en modo sin interfaz con un perfil separado y el pin SPKI de la entrada local. La opción 10 también abrió Edge con perfil aislado. Se verificaron HTTPS, cookie Secure y HttpOnly específica de F12, inicio y cierre de sesión, navegación, recarga, respuesta 401 tras cerrar y redirección SSR a /login. La sonda TLS con el certificado del contenedor negoció TLS 1.3. Tres POST sin origen, con origen de otro puerto o con Fetch Metadata cross-site devolvieron 403. El POST del mismo origen sin sesión devolvió 401.

Doce rutas en claro y oscuro dieron HTTP 200 y conservaron la sesión. Se comprobó el tema en el documento. Las capturas muestran ventas sintéticas sin contenido personal. La prueba automática con Edge es independiente de Chromium Linux. No se atribuye esta cobertura a otros navegadores o al perfil personal de Windows.

Se reprodujo HTTP 429 durante arranques y accesos automatizados sucesivos. Se esperó el vencimiento de la ventana de Redis sin modificarla y se validó el acceso posterior. Si ocurre, esperar cinco minutos antes de repetir la operación. La comprobación 15 también inicia una sesión breve.

