# Límites y decisiones pendientes

- La aprobación de DevCenter no se verificó. Antes de una fase comercial confirmar aplicación, dominio mexicano, HTTPS, URI exacta, PKCE habilitado, permisos mínimos y reglas del proveedor. No se hicieron autorizaciones externas.
- La prueba cubre dos sitios HTTP en red interna. El diseño futuro con distintos subdominios requerirá validar la entrega al panel sin compartir la cookie administrativa, políticas del proxy, redacción de consultas, TLS y cookies Secure. El callback de testing exige JavaScript.
- Los códigos, tokens y formatos restringidos de la simulación no describen todas las respuestas reales. El proveedor ficticio mantiene estado solo en memoria, tiene límites de tamaño y se reinicia sin conservar códigos. No usarlo como proveedor real.
- Los límites de intentos de F04 siguen activos. Espaciar suites completas y recorridos de navegador. No alterar Redis para evitar cuotas.
- F06 queda pendiente según contrato-custodia-tokens.md. No hay cuenta vinculada, renovación, persistencia de grants, operación sobre ventas reales ni webhooks. No activar el entorno habitual a partir de estas pruebas.
- Revisar y autorizar por separado el registro en Git. Conservar la configuración efímera y logs de testing fuera de entregas. No se han creado commits ni etiquetas.
