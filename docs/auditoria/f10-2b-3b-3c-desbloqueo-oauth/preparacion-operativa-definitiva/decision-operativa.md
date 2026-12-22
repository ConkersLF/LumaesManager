# Decisiones operativas de cierre (`Sección 35`)

Con estricto apego a la evidencia verificada y a las condiciones de detención de las **Secciones `16`, `29` y `32`**:

## A. Recuperación de infraestructura: **`PARCIAL`**

**Hechos acreditados:**
- Generado checkpoint local Git `110c4276b17b1087a5c5a6d20b6079addfa19112` (árbol `e7f346be...`) en `main` sin `push` y preservando los `11` checkpoints históricos.
- Recuperado `lumaescommercial-postgres-1` sin recrear (`4dd66e233a81...`), WAL limpio, estado SQL en vivo verificado (`PREPARACION`, `generation=1`, `stopped=false`, `0` flows/tokens, `auth_windows=false`, `Client Secret` diferido), `drain-status` pre-Egress compatible (`CLOSED_AND_RECONCILED`, `rc=0`), nuevo respaldo verificado `lumaescommercial-prep-20261221-recup.box` (`1881` B) y servicios `redis`, `receiver`, `api`, `web`, `proxy` operando saludables en `lumaescommercial:3c-close-01` con `VerifyClosed rc=0` (`0` puertos publicados).
- **Punto de detención:** `commercial-control.ps1 -Action Up` terminó con `LASTEXITCODE=1` al instanciar un stub huérfano `lumaescommercial-egress-1` (`Exited 0`) en red `lumaescommercial_default` debido a la falta de `profiles: [egress]` en `compose.commercial.close-3c.yaml` (`HALLAZGO-OP-01`), impidiendo completar limpiamente `Up` (`rc=0`) y ejecutar `TunnelUp` (`connector-1` permanece detenido en `Exited 255`).

## B. Preparación para tercer intento OAuth: **`BLOQUEADA`**

**Motivos objetivos:**
1. Resolver `HALLAZGO-OP-01` (`profiles: [egress]` en `compose.commercial.close-3c.yaml` / `identity-3c.yaml`), retirar el contenedor stub `lumaescommercial-egress-1` y red `lumaescommercial_default`, y concluir exitosamente `Up` (`rc=0`) + `TunnelUp` (`Etapa 1`).
2. Completar posteriormente con autorización separada la `Etapa 2` (`Seller ID` completo validado privadamente, `InstallClientSecret`, `AddEgress`, `EgressUp`, verificación `Alternativa A` en `PREPARACION`, nuevo respaldo verificado post-`AddEgress` y `EgressDown`).
3. Confirmar resguardo externo separado de la nueva clave `KeyLumaesManager-20261221.txt`.

## C. Autorización comercial: **`NO-GO COMERCIAL`**

Invariable: `0` nuevas llamadas a Mercado Libre, sin `AUTORIZACION_PUNTUAL` y sin iniciar `F10.2B.3B.4`, `F10.2B.4` ni `F13.3`.
