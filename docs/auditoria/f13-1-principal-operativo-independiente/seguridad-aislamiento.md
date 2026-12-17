# F13.1 · seguridad aislamiento

La API nueva se registra solo en simulación privada y repite frontendOnly. Se conserva la autenticación administrativa, la validación de origen y la separación de cookies. La firma no sirve como cookie. Se cerró la superficie del comando a campos y capacidades conocidos y se conservaron los controles de red, TLS y mercado existentes.

La base y Redis de 138 son independientes. El actor de servicio de prueba no recibe credenciales de infraestructura ni sesiones administrativas. El controlador administra datos sintéticos y el mediador es código confiable con acceso SQL de aplicación. La separación no protege contra compromiso de ese controlador o del rol SQL de aplicación. No desplegar estos arneses como servicios comerciales.

No se transfirieron secretos al repositorio ni al intercambio. Las comprobaciones se hicieron localmente con recursos sintéticos. Se mantuvieron intactos los archivos del BAT, la interfaz visual y los informes del checkpoint anterior.

