# Pruebas de recuperación, rotación y falla transaccional (`lumaremed3c`)

## Aislamiento garantizado

Todas las pruebas de respaldo, rotación de claves y rehidratación se ejecutaron exclusivamente en un proyecto Docker efímero separado (`lumaremed3c`, subred aislada sin colisión) usando **material criptográfico y flujos sintéticos únicamente**, construido sobre la imagen etiquetada aparte [`lumaescommercial:f10-2b-3b-3c-remediacion`](revision-reproducible.md).

- **Cero contacto con `lumaescommercial`:** no se leyeron respaldos reales de `D:\RespaldosLumaes\`, no se consultó `C:\Users\Conkers\.lumaes-custodia\` y no se reinició ninguno de los siete contenedores comerciales activos.
- **Limpieza verificada:** el sandbox `lumaremed3c` (contenedores, redes y los 9 volúmenes sintéticos) fue destruido íntegramente al finalizar (`SANDBOX_CLEANUP_EXIT=0`).

## Escenarios comprobados en ejecución real (PostgreSQL + CLI + criptografía)

1. **Recuperación diagnóstica con `scope-review.cjs` y rotación `rekey` (`PRE_SYNC_OK`):**
   - Sembrado en PostgreSQL de instalación sintética en `PREPARACION` (`generation=1`) con 1 flujo `held` (con token y scope cifrado bajo `k1`), 2 flujos `rejected` con `scope` cifrado bajo `k1` (`scopes-3c-v1` y un registro previo `scopes-3a-v1`), y 1 rechazo más reciente con `scope = NULL`.
   - Verificado mediante ejecución real de `scope-review.cjs`: detectó el rechazo posterior con `scope=NULL` y recuperó el diagnóstico previo válido de la misma generación reportando `latestRejection` y `selectedRejection`.
   - Verificado **fallo transaccional y rollback ante error (`k2` sin `k1`)**: al invocar `admin.cjs rekey` retirando prematuramente `k1`, la transacción `REPEATABLE READ` abortó y revirtió todos los cambios sin corromper ni perder `flows.scope`, `flows.tokens` ni `vault_kid`.
   - Verificada **rotación escalonada (`k1+k2`) y posterior retirada de `k1`**: `rekey` recifró de forma atómica tanto `flows.tokens` como los `flows.scope` no vencidos a `k2` conservando `flows.updated` y `until` originales.
2. **Sincronización de llavero y emisión/verificación de respaldo `.box` (`SYNC_OK`, `VERIFY_OUT`):**
   - Sincronizado `/keys/admin/vault_keys` y `config.marker` en los volúmenes del sandbox (necesario porque `admin.cjs:227` exige coincidencia de marcador antes de exportar respaldos).
   - Comprobado `scope-review.cjs` operando únicamente con llave `k2`.
   - Ejecutados `admin.cjs backup` y verificación aislada (`Verify`), obteniendo salida literal:
     `VERIFY_OUT=restored restore_310823cf5595a2ec 1 0 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true`.
3. **Destrucción total de volúmenes de `lumaremed3c` y `Rehydrate` hacia volúmenes vacíos (`REHYDRATE_OUT`):**
   - Destruidos los volúmenes iniciales del sandbox y ejecutada restauración sobre almacenamiento nuevo:
     `REHYDRATE_OUT=rehydrated quarantine 1 0 format=2 schema=37Uij2VTEub9 mode=PREPARACION gen=1 deferred=true`.
4. **Cierre estricto posterior a `Rehydrate` y conservación íntegra de datos (`REHYDRATE_VERIFY_EXIT=0`):**
   - Comprobado bloqueo de `scope-review.cjs` tras `Rehydrate`: `SCOPE_REVIEW_AFTER_REHYDRATE_EXIT=1`.
   - Estado verificado en PostgreSQL tras rehidratar:
     `{"inst":{"mode":"DESHABILITADO","stopped":true,"vault_kid":"k2"},"counts":[{"status":"held","c":1,"tok":1,"scp":1},{"status":"rejected","c":3,"tok":0,"scp":2}]}`.
5. **Limpieza completa del entorno efímero (`SANDBOX_CLEANUP_EXIT=0`):** cero contenedores, redes o volúmenes `lumaremed3c` remanentes.
