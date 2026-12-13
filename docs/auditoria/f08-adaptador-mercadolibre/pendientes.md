# Riesgos abiertos

- Primera conexión bloqueada por las [condiciones de activación](seguridad-activacion.md), el ensayo HTTPS entre subdominios y la verificación de permisos y host mexicano.
- Falta implementar y revisar transporte de red, límites durante streaming, custodia de claves operativas y conexión del barrido al programador. La compatibilidad real de formas, filtros, cuotas y lecturas sin marcado sigue sin probar.
- Mensaje individual y recursos de pago independientes permanecen excluidos. No se autoriza uso de Mercado Pago. No hay envío, marcado ni automatización.
- R2 sigue abierto para producción. El [receptor futuro](handoff-f09-f10.md) necesita tablas, autorización, outbox y pruebas propias. La [recuperación](notificaciones-perdidas.md) aún necesita persistencia de cursores y conciliación.
- La migración se probó solo en recursos desechables. Revisar cambios locales antes de registrar en Git. No se inició F09.
