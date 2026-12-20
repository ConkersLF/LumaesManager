# F10.2B.2B.1 · Conservación de credenciales

Las comprobaciones de consistencia se hicieron dentro de contenedores y en memoria. Se verificaron sal y resumen de OWNER por formato, material CSRF, configuración de vendedor y aplicación, separación de credenciales, llaveros de api y admin, PKCE, marcador recalculado y correspondencia con SQL. Se comprobaron la clave de PostgreSQL, roles, contraseña de archivo y ACL de Redis sin mostrar contenido.

La comparación antes y después de una ejecución satisfactoria devolvió IDENTICAL para los archivos de los ocho volúmenes de configuración y secretos. No se imprimieron valores, huellas sensibles ni identificadores personales. La comparación abarca la ventana de verificación. No existe una referencia anterior al incidente que permita comparar contra el instante de creación.

No se probó la contraseña del propietario mediante inicio de sesión. La evidencia corresponde a integridad y conservación de su material, no al conocimiento de la contraseña. No se generaron llaves nuevas ni se pidió nuevamente el vendedor.
