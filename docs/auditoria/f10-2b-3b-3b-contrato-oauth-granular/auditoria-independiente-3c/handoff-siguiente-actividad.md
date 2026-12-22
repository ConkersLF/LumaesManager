# Handoff y propuesta de continuidad tras la auditoría independiente (`F10.2B.3B.3C`)

## 1. Situación exacta al cierre

- **Código comercial (`infrastructure/commercial/*`):** intacto, sin cambios, con `lumaescommercial` en `ML_MODE=PREPARACION` (`7` contenedores, `0` puertos publicados, `Client Secret` diferido, túnel activo, sin autorización OAuth).
- **Auditoría técnica:** `APROBADA CON OBSERVACIONES` (documentadas en `hallazgos-seguridad.md`).
- **Autorización comercial:** `NO-GO COMERCIAL`. **No existe ticket enviado ni consulta pendiente de respuesta en Mercado Libre Developers** porque el portal bloqueó el formulario por requisito del *Developer Partner Program*.

## 2. Siguiente actividad recomendada (dos carriles separados)

### Carril A — Gestión externa exclusiva del propietario (para destrabar el contrato OAuth)
1. **Custodia externa inmediata (`H-07`):** respaldar fuera de la computadora (gestor de contraseñas o unidad cifrada externa) los dos archivos `KeyLumaesManager-*.txt` y la credencial JSON de túnel alojados hoy solo en `C:\Users\Conkers\.lumaes-custodia\`.
2. **Canal oficial alternativo en Mercado Libre Developers (sin evadir controles):** dado que el formulario automático bajo *Productos → Autenticación y autorización* exige certificación del *Developer Partner Program*, investigar exclusivamente por vías oficiales del propietario:
   - Consultar las opciones disponibles en DevCenter / *Partner Program* (solicitud o elegibilidad de certificación, o formulario oficial general de *Soporte a integradores* / contacto comercial MLM no restringido a Partners).
   - Revisar si DevCenter muestra directamente el identificador técnico o descripción detallada en el panel visual de la app (`Mis aplicaciones → Permisos`, solo inspección visual humana, sin emitir tercer consentimiento ni llamadas API).
   - Verificar que el segundo consentimiento (`F10.2B.3B.3`) siga revocado y no realizar ningún tercer intento hasta obtener confirmación oficial y aprobación expresa.

### Carril B — Trabajo técnico seguro autorizable en paralelo (sin OAuth real)
1. **Correcciones de preparación de auditoría (requiere autorización expresa previa del propietario):**
   - Corregir el comando corrupto en `preparacion-3c.md` (`.\node_modules\.bin\vitest.cmd` + nota POSIX), actualizar el título histórico del test de duplicados (`commercial-environment.test.ts:699`) sin debilitar validaciones, y alinear conteos `819` + `6` independientes (`825` en `45` archivos Vitest) en `docs/TESTING.md`.
   - En `remediación diferida` (cuando se apruebe tocar código comercial en `F10.2B.3B.3C` real): corregir `H-02` (`excluded = []` + protección contra subcadenas/fragmentos en `scope-policy.cjs`), `H-03` (`urn:mp:`/`malformed` en `summary()`), `H-04` (`flows.scope IS NOT NULL` en `scope-review.cjs` y advertencia/recifrado en `rekey`) y `H-06` (soporte `/` en `apps/api/src/market/connection.ts`).
2. **Opciones paralelas sin bloqueo (`actividades-paralelas.md`):** ensayo DR de `Rehydrate`/`rekey` en sandbox aislado o preparación sintética de renovación/alertas de consumo.
3. **Control Git (solo propietario o bajo orden expresa):** revisar el nuevo archivo de pruebas `apps/api/test/oauth-granular-audit-3c.test.ts`, los 17 reportes de `auditoria-independiente-3c/`, el ZIP `f10-2b-3b-3c-auditoria-independiente.zip` y las actualizaciones de `PROJECT_STATUS.md`, `HANDOFF.md`, `CHANGELOG.md` y `ROADMAP.md` antes de cualquier `commit` o `push`.
