# F12.6A · arquitectura entorno local

lumaf12local distingue el perfil persistente de los proyectos de auditoría numerados. Se reutiliza frontend-testing.ps1 con Regression, Audit, Pieces e InteractiveF12 y bloque fijo 134. El último interruptor limita las acciones a infraestructura y verifica el bloque. Las redes privadas, backend y simulador se reparten las primeras tres subredes /26 de 10.247.134.0/24. El cuarto segmento se reserva para la entrada HTTPS. Docker agotó sus rangos predeterminados durante la integración, por eso el segmento de entrada es explícito.

La entrada publica únicamente 127.0.0.1:3450 hacia el puerto TLS interno 3447. Sólo reenvía a web:3000. Los servicios utilizan una imagen local de aplicación compartida entre roles y las imágenes de infraestructura del proyecto. No hay imagen adicional de navegador para el perfil del propietario. Los volúmenes distintos testpg, testredis y engraving sobreviven a stop. El contenedor de entrada se recrea con certificado efímero. Un mutex evita operaciones simultáneas del menú sobre F12.

El primer arranque prepara configuración privada, compila, crea servicios de datos, despliega las migraciones, inicia la aplicación y prepara negocio sintético, custodia y generación F12. Arranques posteriores comprueban recursos existentes y omiten la siembra. Actualizar reconstruye, respalda y aplica migraciones. Abrir exige acceso verificado y no cambia el perfil.

