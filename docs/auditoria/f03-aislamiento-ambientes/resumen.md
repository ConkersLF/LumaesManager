# F03 · Aislamiento de ambientes

11 de diciembre de 2026 · Lumaes Manager

**F03 validada en una copia local aislada.** La integración real continúa deshabilitada. Desarrollo y testing pueden simular con el perfil autorizado. Producción se reconoce como política sin operaciones reales y no puede arrancar con los recursos locales de API o worker. Monitoreo y automatización permanecen reservados y se rechazan.

Base de comparación: checkpoint-f02-estable, commit 2a1863d261360fdf609d1916e07ce0cdf5bab7a9. Se conservaron el índice, los informes F02.2, el actualizador local, las configuraciones habituales y las cinco migraciones. La selección validada contiene las 190 rutas del checkpoint más tres nuevas. Se contrastaron por SHA-256 las 193 rutas finales con la copia probada.

| Puerta | Resultado final |
|---|---|
| Build, cliente Prisma, tipos y lint | Aprobados |
| PostgreSQL vacío y seed ficticio | Cinco migraciones y semilla correctas |
| Vitest | 83/83 en 13 archivos, 53 previas y 30 nuevas |
| WireMock | 79/79 escenarios identificados y aprobados |
| Disponibilidad | Inicio, Pedidos, detalle, Productos y Laboratorio operativos en simulación |
| Producción sin red | Nueve operaciones BFF denegadas, cuatro páginas de laboratorio no disponibles, API y worker rechazaron configuración simulada |
| Contexto Docker | 28 señuelos excluidos y 10 recursos conservados en la prueba independiente |

El perfil base ya no habilita las pantallas de datos ficticios por el solo nombre del ambiente. Para usarlas hay que levantar el perfil de simulación completo. Testing cambia de proyecto, base y volúmenes. Los trabajos de la cola previa no se consumen automáticamente.

No hubo conexión real al proveedor, cambios en cuentas o servicios habituales, publicación, commit ni etiqueta nueva. No se inició F04.

Consultar la [matriz](matriz-ambientes-modos.md), las [políticas](politicas-seguridad.md), los [cambios](cambios-implementados.md), la [operación de Docker](configuracion-docker.md), las [pruebas](resultados-pruebas.md) y los [pendientes](pendientes.md).
