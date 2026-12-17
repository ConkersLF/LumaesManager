# F10.2B.2 · Infraestructura observada

Docker Desktop Linux 29.9.2 en Windows, Compose 5.6.1. En el inventario inicial había 27 contenedores activos. lumaes-manager redirige 3000, 3001, 5434, 6380 y 8085 a loopback. lumaui102 y lumaf12local mantienen sus servicios privados. El bloque 10.247.134.0/24 está ocupado en cuatro subredes. La consulta local no detectó escucha en 80, 443 o 3450 en ese instante. Se reserva 3450 para el propietario.

cloudflared comparte guacamole_default con el escritorio remoto y no mostró montajes. No se inspeccionaron argumentos con secretos ni políticas remotas. Se observaron publicaciones en todas las interfaces para Guacamole 9992, pgAdmin 9991, PostgreSQL 5433 y JBoss 8091 y 9990. Esto no demuestra exposición a Internet. Revisar firewall por separado antes de alojar datos comerciales. guacd permanece interno en Docker.

compose.yaml, infrastructure/docker/compose.testing.yaml y scripts/frontend-testing.ps1 son referencias locales. scripts/local-https.cjs verifica un certificado de laboratorio. Ninguno constituye un despliegue comercial aprobado. Es viable ensayar temporalmente en esta máquina con aislamiento. Para disponibilidad continua se recomienda un host dedicado con almacenamiento cifrado, supervisión y recuperación probada. No se contrató infraestructura.
