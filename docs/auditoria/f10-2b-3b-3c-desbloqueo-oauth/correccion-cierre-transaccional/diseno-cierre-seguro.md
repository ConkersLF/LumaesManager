# Diseno cierre seguro

El administrador bloquea installation durante una transacción corta, cierra las ventanas activas, revoca pending y returned y establece PREPARACION. Las filas exchanging no se reclasifican por edad durante close-auth. El informe SQL se utiliza solo tras salida correcta del proceso. La consulta posterior drain-status exige instalación correcta, sin STOP y en PREPARACION. Un resultado incompatible o desconocido impide llegar a Docker. No existe atomicidad entre el proveedor, PostgreSQL y Docker.
