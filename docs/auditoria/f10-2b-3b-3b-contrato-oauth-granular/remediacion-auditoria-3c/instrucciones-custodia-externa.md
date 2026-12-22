# H-07 — Instrucciones privadas de custodia externa

## Objetivo

Completar la custodia externa e independiente de los respaldos comerciales cifrados y del material criptográfico recuperado, sin exponer secretos, claves privadas ni credenciales del túnel en el repositorio, en logs ni en el chat.

## Inventario de ubicaciones documentadas

- **Respaldos cifrados (`.box`):** `D:\RespaldosLumaes\`
  - Respaldo histórico del 17 de diciembre (`lumaescommercial-prep-20261217-155000.box`).
  - Respaldo posterior del 20 de diciembre registrado en [`docs/SECURITY.md`](../../../SECURITY.md).
- **Claves de recuperación y credencial del túnel comercial:** `C:\Users\Conkers\.lumaes-custodia\`
- **Historial Git recuperado:** repositorio local en `D:\Desarrollo\LumaesManager` y bundle histórico fuera de línea.

> Nota de alcance: durante esta remediación no se leyeron respaldos reales ni archivos privados dentro de `C:\Users\Conkers\.lumaes-custodia\` ni `D:\RespaldosLumaes\`. No se consideran entregables de auditoría.

## Reglas obligatorias de separación

1. **Separar respaldo cifrado (`.box`) de clave de recuperación:** no almacenar archivos `.box` junto con la clave o frase/llavero necesario para abrirlos en el mismo soporte físico o cuenta de nube.
2. **Separar credencial del túnel Cloudflare de las claves de respaldo:** la credencial del túnel comercial (`lumaescommercial`) controla exposición de red externa y debe custodiarse en un contenedor/secreto independiente de la clave de recuperación de PostgreSQL/tokens.
3. **Nunca versionar ni incluir en paquetes de intercambio:** mantener fuera del índice Git, fuera de `.zip` de auditoría y fuera de prompts/transcripciones.
4. **No sobrescribir copias previas:** conservar intacto `lumaescommercial-prep-20261217-155000.box` junto con el respaldo del 20 de diciembre y cualquier respaldo futuro generado tras rotaciones de llave.

## Procedimiento privado paso a paso (solo propietario)

1. **Identificación sin exposición (`marker` / fecha / generación):**
   - Registrar en una bitácora privada cifrada del propietario (por ejemplo, gestor de contraseñas hardware o volumen BitLocker/VeraCrypt offline) qué respaldo corresponde a cada clave:
     - Entrada A: respaldo del **17 de diciembre** (`lumaescommercial-prep-20261217-155000.box`, Generación 1, `format=2`, `PREPARACION`, anterior a los dos intentos OAuth reales) → identificador de clave/marcador asociado.
     - Entrada B: respaldo del **20 de diciembre** (`PREPARACION`, tras recuperación de `lumaescommercial`) → identificador de clave/marcador asociado.
2. **Copia externa cifrada del respaldo (Soporte/Destino 1):**
   - Copiar `D:\RespaldosLumaes\lumaescommercial-prep-20261217-155000.box` y el respaldo del 20 de diciembre a un medio externo cifrado o almacenamiento externo dedicado (por ejemplo, unidad USB cifrada con BitLocker/VeraCrypt o repositorio privado cifrado sin llaves).
   - Verificar integridad del archivo copiado mediante `Get-FileHash -Algorithm SHA256` comparando el digest origen en `D:\RespaldosLumaes\` contra la copia externa.
3. **Copia externa separada de claves de recuperación (Soporte/Destino 2):**
   - Respaldar las claves de recuperación ubicadas en `C:\Users\Conkers\.lumaes-custodia\` en un **medio o bóveda física/lógica distinta** del Destino 1 (por ejemplo, segundo dispositivo USB cifrado o bóveda offline separada).
   - Verificar igualmente su checksum SHA-256 tras la copia, sin imprimir su contenido en terminal compartida.
4. **Custodia separada de credenciales de Cloudflare Tunnel:**
   - Respaldar la credencial/token del túnel comercial en una entrada separada dentro de la bóveda administrativa del propietario, desacoplada tanto del medio `.box` como del llavero de base de datos, indicando que su compromiso requeriría rotación inmediata en Cloudflare Zero Trust.
5. **Copia redundante del historial Git recuperado:**
   - Conservar el bundle Git recuperado junto al Destino 1 o en un respaldo de código fuente cifrado distinto del repositorio remoto si contiene ramas de trabajo locales no publicadas.
6. **Prueba futura de recuperación aislada (sin afectar producción):**
   - Antes de dar por definitiva una copia tras cualquier rotación futura, validar el procedimiento en un proyecto Docker temporal y aislado con `Rehydrate` (modo cerrado resultante `DESHABILITADO` y `stopped=true`) y destruirlo al finalizar, sin restaurar jamás sobre `lumaescommercial`.

## Criterio de cierre de H-07

La custodia externa **permanece pendiente** hasta que el propietario ejecute estos pasos y confirme expresamente que:
- Existen copias externas cifradas verificadas por SHA-256 tanto de los `.box` (17 y 20 de diciembre) como de las claves.
- Respaldo, claves de recuperación y credencial del túnel permanecen separados.
- Quedó registrada privadamente la correspondencia clave ↔ respaldo.
