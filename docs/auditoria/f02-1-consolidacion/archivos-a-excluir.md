# Exclusiones propuestas, sin borrar archivos

## Material fuera del punto de restauración

- Reservar los siete ZIP históricos y el nuevo ZIP F02.1. Son empaquetados de intercambio. Los README de raíz de v01 a v04 no coinciden por huella con ningún archivo suelto actual. Conservar esas versiones localmente como historia, sin afirmar que se pueden regenerar idénticas. La tabla muestra entradas de archivo coincidentes por SHA-256 frente al árbol suelto, sin extraer nada.
- Conservar localmente las 68 capturas de salida v01–v05 (11, 12, 13, 15 y 17). Son evidencia histórica de pantallas, no dependencias. Solo una pareja es duplicado binario exacto: v02 01-escritorio-1920x1080-normal.png y v03 12-no-regresion-pedidos-1920x1080.png. Las demás pueden tener valor visual distinto. Se proponen las cinco parejas originales HTML/PNG de entrada como referencias canónicas. Ninguna guía de WireMock se excluye.
- Reservar scripts/actualizar-lumaes.bat para revisión independiente. Su flujo usa el proyecto habitual y ejecuta pnpm test allí. No se necesita para instalar ni validar desde cero. No se ejecutó. No ignorar globalmente los BAT.
- Excluir .env, .env.testing y .local/ completos. Esta última contiene la copia desechable F02, registros y datos de simulación locales. Excluir asimismo dependencias, compilados, cobertura, tiendas, logs, volcados, respaldos, credenciales y caches. No son insumos de la restauración.

## Ajustes mínimos propuestos para .gitignore

Las reglas actuales ya excluyen .env y .env.*, permiten .env.example, omiten .local/, backups/, *.dump, *.sql.gz, *.log, *.tmp, *.pem, *.key, *.pfx y artefactos habituales. git check-ignore confirmó ambas configuraciones reales y la copia local. La excepción de plantilla es global. Limitarla a la raíz sustituyendo !.env.example por !/.env.example y añadir, previa aprobación:

~~~gitignore
*.env
*.env.*
!/.env.example
*.p12
*.jks
*.kdbx
*.sqlite
*.sqlite3
*.db
*.bak
*.backup
/.npmrc
/docs/auditoria/intercambio/*.zip
/docs/ui-reference/intercambio/*.zip
/docs/ui-reference/*/entrega-frontend/capturas/
~~~

Dejar una única excepción para la plantilla al final de las reglas de entorno. No ignorar globalmente SQL, PNG, JSON ni ZIP. Verificar la plantilla y las cinco migraciones tras el cambio. Si se necesita un .npmrc reproducible, evaluar una versión sin credenciales antes de admitirlo. Git no protege el contexto Docker. Construir desde la selección limpia y mantener los secretos fuera del contexto. No se aplicaron cambios a las reglas.

## Comparación de paquetes

| Archivo | Coinciden / total | Extensión distinta |
|---|---:|---|
| docs/auditoria/intercambio/f01-estado-actual.zip | 4/4 |  |
| docs/auditoria/intercambio/f02-estabilizacion.zip | 6/6 |  |
| docs/ui-reference/intercambio/v01-pedidos-bandeja-entrega.zip | 14/15 | .md |
| docs/ui-reference/intercambio/v02-pedidos-refinamiento-entrega.zip | 16/17 | .md |
| docs/ui-reference/intercambio/v03-inicio-dashboard-entrega.zip | 17/18 | .md |
| docs/ui-reference/intercambio/v04-productos-reglas-entrega.zip | 19/20 | .md |
| docs/ui-reference/intercambio/v05-laboratorio-simulacion-entrega.zip | 22/22 |  |

## Lista exacta reservada antes de la entrega

~~~text
docs/auditoria/intercambio/f01-estado-actual.zip
docs/auditoria/intercambio/f02-estabilizacion.zip
docs/ui-reference/intercambio/v01-pedidos-bandeja-entrega.zip
docs/ui-reference/intercambio/v02-pedidos-refinamiento-entrega.zip
docs/ui-reference/intercambio/v03-inicio-dashboard-entrega.zip
docs/ui-reference/intercambio/v04-productos-reglas-entrega.zip
docs/ui-reference/intercambio/v05-laboratorio-simulacion-entrega.zip
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/01-bandeja-escritorio-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/02-filtro-por-revisar-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/03-drawer-detalle-unificado-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/04-drawer-multiproducto-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/05-drawer-asignacion-por-pieza-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/06-modo-oscuro-1920x1080.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/07-portatil-1366x768.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/08-tableta-820x1024.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/09-movil-bandeja-390x844.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/10-movil-drawer-390x844.png
docs/ui-reference/v01-pedidos-bandeja/entrega-frontend/capturas/11-no-regresion-laboratorio.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/01-escritorio-1920x1080-normal.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/02-portatil-1366x768-normal.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/03-tableta-820x1024-normal.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/04-tableta-820x1024-filtros-activos.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/05-movil-390x844-normal.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/06-movil-390x844-chips-activos.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/07-movil-390x844-drawer.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/08-modo-oscuro-escritorio-1920x1080.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/09-modo-oscuro-movil-390x844-chips.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/10-estado-sin-resultados-1366x768.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/11-no-regresion-inicio.png
docs/ui-reference/v02-pedidos-refinamiento/entrega-frontend/capturas/12-no-regresion-laboratorio.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/01-escritorio-normal-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/02-portatil-normal-1366x768.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/03-tableta-normal-820x1024.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/04-movil-normal-390x844.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/05-escritorio-oscuro-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/06-movil-oscuro-390x844.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/07-diagnostico-abierto-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/08-estado-vacio-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/09-estado-sin-urgentes-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/10-estado-error-parcial-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/11-estado-no-disponible-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/12-no-regresion-pedidos-1920x1080.png
docs/ui-reference/v03-inicio-dashboard/entrega-frontend/capturas/13-no-regresion-laboratorio-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/01-escritorio-normal-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/02-portatil-normal-1366x768.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/03-tableta-normal-820x1024.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/04-movil-normal-390x844.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/05-escritorio-oscuro-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/06-movil-oscuro-390x844.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/07-filtros-combinados-chips-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/08-drawer-detalle-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/09-guia-ampliada-modal-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/10-alta-regla-formulario-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/11-estado-vacio-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/12-estado-error-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/13-separacion-laboratorio-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/14-no-regresion-inicio-1920x1080.png
docs/ui-reference/v04-productos-reglas/entrega-frontend/capturas/15-no-regresion-pedidos-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/01-escritorio-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/02-portatil-1366x768.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/03-tableta-820x1024.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/04-movil-390x844.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/05-oscuro-escritorio-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/06-oscuro-movil-390x844.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/07-timeline-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/08-mensajeria-guias-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/09-guia-ampliada-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/10-historial-seleccion-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/11-reset-confirmacion-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/12-estado-vacio-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/13-error-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/14-movil-resultado-390x844.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/15-no-regresion-inicio-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/16-no-regresion-pedidos-1920x1080.png
docs/ui-reference/v05-laboratorio-simulacion/entrega-frontend/capturas/17-no-regresion-productos-1920x1080.png
scripts/actualizar-lumaes.bat
~~~

Paquete adicional excluido: docs/auditoria/intercambio/f02-1-consolidacion.zip.
