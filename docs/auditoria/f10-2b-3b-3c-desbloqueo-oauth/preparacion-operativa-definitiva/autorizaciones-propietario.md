# Autorizaciones del propietario registradas (`Sección 4`)

## 1. Autorización inicial (recepción de especificación)

Autorizadas de entrada: inspecciones no destructivas, verificaciones de código, inventario de infraestructura, comprobaciones de imágenes, preparación de comandos y documentación.

## 2. Autorización consolidada otorgada para Etapa 1 (2026-12-21)

El propietario confirmó expresamente en sesión:
- Confirmación de pendientes de `H-07` (`1` y `2`: almacenamiento externo separado de copias y llaves, y disponibilidad de llave del `17` de diciembre).
- Autorización explícita para los puntos `1`–`5` de la Etapa 1:
  1. Crear el checkpoint local Git (`110c427` en `main`).
  2. Recuperar PostgreSQL existente (`lumaescommercial-postgres-1`).
  3. Recuperar los restantes servicios comerciales (`Up`).
  4. Desplegar la imagen `lumaescommercial:3c-close-01` mediante `$close3c`.
  5. Recuperar el túnel comercial existente (`TunnelUp` — **detenido antes de ejecutarse** por `HALLAZGO-OP-01` en `Up`).

## 3. Autorización adicional del respaldo nuevo verificable (`Opción 2`)

Tras reportar el propietario que no localizó la clave correspondiente al `.box` histórico del `20` de diciembre (`lumaescommercial-prep-20261220-123135.box`), optó por ejecutar privadamente la generación de una nueva clave (`GenerateKey`) y un nuevo respaldo cifrado verificado (`Backup` + `Verify`) sobre el PostgreSQL vivo actual (`lumaescommercial-prep-20261221-recup.box`).

## 4. Autorizaciones NO solicitadas ni otorgadas (Etapa 2 pendiente)

Al detenerse la Etapa 1 en estado `PARCIAL` por `HALLAZGO-OP-01`, **permanecen sin solicitarse ni ejecutarse**:
- Instalación privada del `Client Secret`.
- Aprovisionamiento de `Egress` (`AddEgress`).
- Generación y verificación del respaldo comercial posterior a `AddEgress`.
- Activación de la `Alternativa A` (`LUMAES_IDENTITY_REVIEW=candidate-3c`) en `PREPARACION`.
- Ninguna autorización abre `AUTORIZACION_PUNTUAL` ni habilita `F10.2B.3B.4`.
