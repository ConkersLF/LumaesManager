# Aislamiento, parada y recursos

El perfil anterior lumaaudit121 estaba detenido y tenía datos usados. Se verificó código 137 y OOMKilled falso en su simulador OAuth. El proceso Node como PID 1 no tenía un procedimiento explícito de cierre del servidor. El resultado previo era compatible con agotamiento del periodo de gracia. Se añadió gestión de SIGTERM y SIGINT al proveedor de prueba del proyecto, con cierre de servidor y conexiones ociosas. No se modificó el contenedor antiguo ni servicios ajenos.

Se reutilizó la imagen anterior para el punto inicial de doce migraciones. Una sola composición independiente lumaaudit122 agrupó las validaciones. Se verificaron colisiones, directorio y propiedad, etiquetas de volúmenes, identidad de proyecto, base de prueba, perfiles y redes internal. Subredes 10.247.122.0/26, 10.247.122.64/26 y 10.247.122.128/26 para private, backend y simulator. Ningún puerto publicado. El servidor HTTPS de prueba se limitó al loopback del contenedor. Los servicios protegidos y el lanzador habitual no se alteraron.

En el ensayo físico se detuvieron únicamente lumaaudit122-redis-1 y lumaaudit122-postgres-1, ambos con salida 0. Se restauraron para verificar integridad y repetir la regresión. El proceso hijo terminado intencionalmente en el escenario P era aislado. No fue un servicio Docker del propietario.

| Servicio al cierre final | Código | Observación |
|---|---:|---|
| oauthfake | 0 | Cierre correcto con el nuevo manejador |
| Worker, PostgreSQL y Redis | 0 | Salida normal |
| Web, API y WireMock | 143 | Terminación por SIGTERM. No acredita vaciado interno exhaustivo |

Los siete servicios quedaron exited con OOMKilled falso. Ninguno terminó con código 137 al cierre final. Candidatos a retirada posterior previa autorización son esos siete contenedores detenidos, tres redes de la composición, imágenes locales de aplicación, dependencias y navegador, y volúmenes lumaaudit122_testpg y lumaaudit122_testredis con bases lumaes_test y lumaes_fresh. Preservar evidencia antes de retirar recursos. Sin limpieza global, eliminación de volúmenes ni modificación de servicios personales.

No se utilizaron credenciales o mensajes reales. Los archivos privados de control, cuentas ficticias, claves de prueba, logs originales y bases quedan fuera del paquete.
