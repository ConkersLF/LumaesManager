# Matriz previa a la primera conexión

Todos los controles de alta siguen cerrados. La prioridad se refiere a una operación real. La columna final indica si impide el primer contacto OAuth o una lectura inicial limitada. Un requisito posterior puede bloquear el monitoreo automático aunque permita una consulta puntual.

|Pendiente y evidencia|Impacto y gravedad|Dependencia y propuesta|Aceptación|Bloquea primera conexión|
|---|---|---|---|---|
|OAuth entre sitios. F10 usó subdominios de contract.test|Retorno y continuidad de sesión, crítica|Ingeniería y dominios privados distintos. Ensayar PKCE, state y sesión|Chromium y Edge completan retorno y rechazan sesión ajena, repetición y revocación|Sí|
|Transporte. Solo HTTPS privado|Destino y datos sin validar, crítica|Adaptador, permisos y aprobación. Preparar destino autorizado por capacidad|Revisión TLS, cuotas, identidad de vendedor y negativa de redirecciones antes de prueba autorizada|Sí|
|Egreso restringido. La red interna no aporta política productiva|Exfiltración, crítica|Infraestructura. Política por servicio y destino|Se permite solo la lista aprobada y se auditan rechazos|Sí|
|Secretos. Archivos efímeros de laboratorio|Custodia indebida, crítica|Gestor externo con permisos mínimos y rotación|Rotación y recuperación probadas sin registrar claves ni tokens|Sí|
|Alta. Sin cuenta real aprobada|Vinculación incorrecta, crítica|Propietario. Identificar cuenta, ventanas, capacidades y consentimiento|Acta explícita por etapa y cuenta|Sí|
|market_disabled sigue validado|Alta imposible por diseño, crítica|Revisión SQL separada, plan reversible sin convertir fixtures|Ensayo documentado en copia, autorización y separación de generaciones|Sí|
|Administración. F04 local|Acceso público indebido, alta|Autenticación reforzada, gestión de sesión y proxy|Acceso reforzado probado antes de exposición|Sí para exposición|
|Origen de notificaciones y R2. Solo receptor privado|Eventos falsificados o perdidos, crítica|Perímetro confiable, autenticación y carga de extremo a extremo|Rechazo verificable y latencia, persistencia y reenvío aprobados|No para identidad, sí para receptor|
|Renew. Pruebas ficticias y UNCERTAIN|Pérdida de acceso, alta|Custodia y coordinación entre réplicas|Una renovación por versión, incertidumbre y revocación recuperables|Para uso persistente|
|98 obligaciones históricas en REVIEW según F10.1|Duplicados, alta|Revisión individual y deduplicación autorizada|Trazabilidad por obligación sin replay masivo|No para cuenta nueva|
|missed_feeds. gap reproducido en ventana de 48 h|Cobertura parcial, alta|Validar reloj, márgenes y conciliación|Casos de borde y huecos reales distinguidos, alerta conservada|No para lectura, sí para cobertura garantizada|
|SSR. Host no permitido recibe HTML 200 sin datos de contrato|Interpretación errónea por clientes, media|Revisar semántica antes del streaming|403 o 404 en detalle fuera del perfil, BFF sigue cerrado|No|
|Infraestructura. Solo red y TLS de ensayo|Falta de entorno definitivo, crítica|HTTPS, dominios aislados, proxy, Redis cifrado y separación de redes|Despliegue revisado sin exposición directa de internos|Sí|
|Supervisión. Servicios unknown en instantánea|Caídas invisibles, alta|Supervisor, latidos con caducidad y alertas durables|Pérdida de réplica genera aviso y recuperación observable|Para monitoreo|
|Interruptor. Solo corte local|Réplicas descoordinadas, crítica|Distribución de época y cierre por defecto|Todas las réplicas confirman corte y no reanudan desde navegador|Sí antes de operación distribuida|
|Respaldo. Solo restauración sintética|Pérdida o reutilización de credenciales, alta|Retención cifrada, objetivos de recuperación y cuarentena|Restauración independiente y reautorización selectiva verificadas|Antes de persistir datos reales|
|Mercado Libre. Sin constancia de aprobación|Acceso sin permisos, crítica|Aprobación de app, redirect URI, permisos, límites y tópicos|Confirmaciones del proveedor y propietario para cada capacidad|Sí|

El arranque local y el puerto HTTPS están operativos. La asignación explícita de subred resuelve el ensayo actual. No demuestra disponibilidad futura de rangos automáticos. La limpieza selectiva sigue sin ejecución acreditada.
