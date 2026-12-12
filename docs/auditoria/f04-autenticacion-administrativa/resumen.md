# F04 · Autenticación administrativa

12 de diciembre de 2026 · Lumaes Manager · Entrega local sin commit

**La autenticación administrativa está implementada y validada en testing.** El código se incorporó al árbol de trabajo. La base habitual no se migró, no se creó una cuenta del propietario y los servicios de desarrollo no se actualizaron. Abrir el entorno anterior no equivale a ejecutar esta entrega.

| Verificación | Resultado |
|---|---|
| Base de partida | checkpoint-f02-estable, 2a1863d261360fdf609d1916e07ce0cdf5bab7a9 y F03 local |
| Integridad | 27 huellas de F03 comprobadas antes de trabajar. 193 entradas iniciales y 205 finales contrastadas |
| Cambio técnico | 24 modificaciones, 12 altas, una migración nueva y las cinco anteriores intactas |
| Instalación y actualización | 6 migraciones desde cero y transición 5 → 6 en otra base |
| Vitest | 117/117, incluidas las 83 de referencia y 34 nuevas |
| Simulador | 79/79 escenarios, sin conexión real |
| Navegador | Ocho capturas originales y recorrido autenticado hasta el cierre |

El acceso se realiza mediante /login. El servidor valida la identidad y el rol del propietario en el negocio local. El laboratorio conserva las restricciones de F03 incluso con sesión válida. La cuenta administrativa no autoriza ninguna operación de Mercado Libre.

## Guía de lectura

- [Operación del administrador](operacion-administrador.md) y [migraciones](migraciones.md).
- [Arquitectura](arquitectura-autenticacion.md), [sesiones](modelo-sesiones.md) y [rutas](matriz-rutas-permisos.md).
- [Inventario del parche](cambios-implementados.md), [pruebas y capturas](resultados-pruebas.md) y [pendientes](pendientes.md).

No se habilitaron producción, OAuth, PKCE, tokens del canal, webhooks ni conectividad comercial. No se inició F05. La etiqueta anterior no contiene F03 ni F04.
