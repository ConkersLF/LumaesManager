# F13.2 · arquitectura servicios autonomos

El agente continuo agrupa la fuente de eventos sintéticos, el reloj de sincronización y los turnos de despacho, consumo y recuperación. El mediador privado ejecuta operaciones acotadas usando el motor Sales existente. El proveedor vive en otro proceso con su propio sistema de archivos.

```text
OWNER → BFF → revisión, clave pública y concesión limitada en PostgreSQL
Aprovisionador → identidad privada de prueba → agente sin red
                                                 ↓ firma Ed25519
                                              socket Unix
                                                 ↓
                                       mediador con dos turnos
                                         ↙        ↓         ↘
                              PostgreSQL     Redis/BullMQ    proveedor TLS local
                                    ↓
                        SalesOrder, SalesLine, SalesShipment y SalesEffect
```

La red de backend no publica puertos al host. El proveedor comparte el espacio de red del mediador para que el transporte privado F08 siga usando 127.0.0.1. No comparte claves del agente ni la cuenta humana. La interfaz web solo interviene en el control de permisos y en las consultas del administrador.

