# Estado comercial e infraestructura protegida

## Proyecto comercial `lumaescommercial`

Durante toda esta actividad `lumaescommercial` permaneció **intacto y aislado**:
- **Estado de contenedores:** `running(7)` activos sin reinicios, sin reconstrucción en sitio y sin aplicar la nueva imagen `lumaescommercial:f10-2b-3b-3c-remediacion`.
- **Modo operativo:** `PREPARACION` (`ML_MODE=PREPARACION`, Generación 1).
- **Exposición de red:** cero puertos comerciales publicados directamente hacia el host Windows; túnel Cloudflare comercial intacto sin cambios de configuración ni DNS.
- **Credenciales y OAuth:** Client Secret diferido, sin autorización OAuth vinculada, revocación previa confirmada por el propietario, sin tercer consentimiento ni consultas externas a Mercado Libre.
- **Volúmenes comerciales:** se conservan exactamente los `10` volúmenes existentes (`lumaescommercial_egresskey` inexistente; no se creó ni modificó ningún volumen o llave comercial, ni se ejecutó `Provision`, `AddEgress`, `Rehydrate` o `rekey` sobre `lumaescommercial`).
- **Registros históricos anteriores al formateo:** no se reconstruyeron artificialmente flujos rechazados ni filas históricas de auditoría en la base recuperada.

## Protección de otros entornos y servicios del host

Permanecieron intactos sin intervenciones destructivas ni pérdida de volúmenes:
- Entornos del proyecto: `lumaui102` (`running(7)`), `lumaf12local`, `lumareg102`, `lumaes-manager-test-f03` (`exited(7)`), `rem.lumaes.store` y respaldos/llaves en `D:\RespaldosLumaes\` y `C:\Users\Conkers\.lumaes-custodia\`.
- Laboratorio `lumaaudit155`: reutilizado únicamente en modo de pruebas (`APP_ENV=testing`, `ML_MODE=disabled`) para regresión en Linux y devuelto limpio al concluir.
- Infraestructura ajena al proyecto en Docker: `guacamole` (`running(4)`), `jboss` (`running(2)`) y `postgresql` (`running(2)`), verificados intactos en `docker compose ls -a`.
