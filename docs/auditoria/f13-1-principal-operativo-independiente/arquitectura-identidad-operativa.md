# F13.1 · arquitectura identidad operativa

La administración y el proceso de firma tienen entradas separadas. Ninguna operación privada llama al proveedor. El mediador pertenece al dominio de confianza de la aplicación y es el único que usa el cliente PostgreSQL durante la resolución.

```text
OWNER → BFF de mismo origen → AdminAuth → manage → concesión y auditoría
Proceso Ed25519 → solicitud firmada → executeOperational
                                      ↓
                         bloqueo + conexión + gate + Interlock
                                      ↓
                       reserva → nueva comprobación → recuento
                                      ↓
                           recibo interno y auditoría
```

Un solo principal y una sola capacidad evitan un sistema general de IAM. La entrada de servicio es una función interna, sin puerto ni ruta que acepte pruebas de servicio. En el laboratorio, el controlador orquesta ambas identidades por separado. El código de ejecución no depende de AdminSession.

