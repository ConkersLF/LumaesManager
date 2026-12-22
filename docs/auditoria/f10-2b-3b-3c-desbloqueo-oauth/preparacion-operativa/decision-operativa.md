# Decisiones operativas independientes (Sección 30)

Con estricto apego a la evidencia verificada en esta sesión y a las compuertas obligatorias de las Secciones 4, 9, 10, 12 y 24:

## A. Recuperación de infraestructura: **`BLOQUEADA`**

**Motivo objetivo:**
- No existe aún confirmación privada del propietario sobre custodia externa **`H-07`** (Sección 10).
- No existe autorización expresa del propietario para ejecutar las operaciones `1`–`7` de la Sección 4 (`lumaescommercial` permanece intacto y detenido en `Exited (255)` × `7` conservando sus `10` volúmenes, sin haber iniciado PostgreSQL ni modificado contenedores, túnel o secretos).
- Las inspecciones no destructivas del workspace, imagen candidata, Compose en seco y contenedores `lumaescommercial` concluyeron sin incidencias destructivas.

## B. Preparación para el tercer intento: **`BLOQUEADA`**

**Motivo objetivo:**
1. Requiere completar primero la recuperación controlada de infraestructura (**A**), validar SQL vivo, confirmar `Seller ID`, instalar `Client Secret`, aprovisionar `egress` (`AddEgress`) y obtener respaldo comercial verificado.
2. **Bloqueo técnico adicional acreditado en Sección 9:** En [`scripts/commercial-control.ps1`](../../../../scripts/commercial-control.ps1), `CloseAuthWindow` recrea `--force-recreate egress api web` tras solo `10` s aunque `inFlightExchanging > 0` (`callApiInternal` `17` s / `uncertain` `30` s) y `EgressDown` no verifica `inFlightExchanging > 0`, existiendo riesgo de interrumpir una custodia legítima en vuelo antes de su persistencia; adicionalmente `admin.cjs:188` correlaciona `unreconciledTokenWindows` por generación y no por ventana/flujo. Conforme a la Sección 9 (*"Si existe un defecto que pueda causar pérdida de credenciales, documenta el bloqueo y detén la promoción"*), se detiene la promoción a ventana puntual hasta corregir dicho punto con especificación posterior.
3. Requiere autorización expresa sobre **Alternativa A** vs política clásica.

## C. Autorización comercial: **`NO-GO COMERCIAL`**

Vigencia invariable hasta completar **A**, resolver **B**, acreditar decisión expresa sobre scopes y recibir autorización explícita posterior para abrir ventana puntual (`F10.2B.3B.4` no iniciada).
