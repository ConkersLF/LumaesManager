# F10.2B.2B.1 · Corrección implementada

scripts/commercial-provision.ps1 incorpora VerifyProvision y reutiliza Test-SecretVolumePermissions sin shell intermedio. La nueva ruta no pasa por los prompts ni llama a Provision, migrate, guard, up, restore o creación de secretos. Requiere etiquetas de volumen y proyecto correctas, solo PostgreSQL activo y sano, montajes pgdata y pgkey propios y ausencia de puertos publicados. Si falta alguna condición, sale con error.

Se usa la imagen local existente sin pull y el código versionado mediante bind de solo lectura. Los volúmenes verificados se montan readonly con volume-nocopy. El contenedor efímero no monta pgdata y comparte el espacio de red del PostgreSQL identificado para consultar loopback. No se escribe un archivo de estado. El proceso reduce UID y GID a 1000 antes de usar los lectores normales y conectarse. Todas las conexiones piden default_transaction_read_only y la principal utiliza una instantánea READ ONLY que termina con ROLLBACK.

Los pasos explícitos de instalación futura de cliente y túnel usan variantes separadas del inventario de archivos. Esas acciones no se ejecutaron. La comprobación de alta cerrada exige ausencia de ambos valores.
