# F13.2 · seguridad aislamiento

Se limitaron los destinos a recursos privados de auditoría. La prueba no recibió credenciales reales ni leyó los datos del entorno interactivo. Las claves de firma, TLS y adaptación del proveedor permanecen fuera de Git y del ZIP. La configuración local del mediador se deriva de la composición de auditoría y se guarda en .local. No se publicaron puertos ni se modificó la confianza TLS del sistema.

La identidad de servicio no es una sesión de administrador. El registro, concesión y revocación usan el BFF con OWNER y control de origen. El firmante no puede escribir en el control o acceder a la base. Los contratos rechazan identidad comercial externa, órdenes de administración y mensajería. El mediador rechaza los campos ajenos de la cola. El ensayo de autorización no autoriza ningún uso comercial.

No se revisó exhaustivamente todo el historial Git ni se verificó resistencia frente al control hostil del equipo. Los controles se limitan al proyecto y al conjunto de pruebas sintéticas.

