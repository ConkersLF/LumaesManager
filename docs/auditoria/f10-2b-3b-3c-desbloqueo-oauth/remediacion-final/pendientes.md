# Pendientes y compuertas de autorización

| Elemento | Clasificación | Detalle objetivo | Requisito para avanzar |
| :--- | :--- | :--- | :--- |
| **`H-07` Custodia externa** | Pendiente privado del propietario | Respaldos del 17 y 20 dic (`D:\RespaldosLumaes\`), claves de recuperación, credencial del túnel y bundle Git (`C:\Users\Conkers\.lumaes-custodia\`) | Confirmación manual del propietario tras resguardo externo cifrado |
| **`HALLAZGO-09` Recuperación de `lumaescommercial`** | Pendiente operativo autorizado | `7` contenedores en `Exited (255)`, `10` volúmenes intactos, imagen activa aún `:2a`, sin `egresskey` ni `Client Secret` | Autorización expresa para ejecutar Fase A de [`guia-preparacion-operativa.md`](guia-preparacion-operativa.md) |
| **Acreditación literal de scopes granulares ML / DevCenter** | Bloqueo externo vigente | Formulario ML Developers bloqueado por requisito *Developer Partner Program*; no se conoce el literal histórico de `375` chars | Vía oficial alternativa con soporte ML o elección explícita de Alternativa A/B |
| **Elección Alternativa A vs B (`HALLAZGO-05`)** | Decisión arquitectónica pendiente | **A:** usar gramática `candidate-3c` actual con diagnóstico ampliado; **B:** ampliar gramática de identificación para `_` o más segmentos (requiere nueva especificación) | Aprobación expresa del propietario antes de abrir `AUTORIZACION_PUNTUAL` |
| **Revisión focalizada de Codex (opcional)** | Recomendación acotada | Solo como segunda mirada puntual sobre el diff de remediación (`oauth.cjs`, `egress.cjs`, `server.cjs`, `scope-review.cjs`, `.ps1`) antes de `commit`/despliegue comercial | Opcional a criterio del propietario para optimizar cuota |
| **`H-06` (`connection.ts`)** | Diferido por contrato | Adaptador histórico de testing/F10.2B.4 rechaza `/` y exige subconjunto clásico | Acreditación oficial de contrato granular |
| **Pendiente visual menor (`favicon`)** | Diferido visual no bloqueante | `404` de consola en navegación general por ausencia de `favicon.ico` | Fuera de alcance de seguridad OAuth |
| **`F10.2B.3B.4`, `F10.2B.4`, `F13.3`, `market_disabled`** | Bloqueadas / Pausadas | Capacidades operativas y panel productivos no habilitados (`held != cuenta comercial activa`) | Cierre formal de `F10.2B.3B.3C` e hitos posteriores autorizados |
| **Estado Git (`commit`/`push`/`tag`)** | En espera de autorización | Cambios locales sin commit preservando `49421b6` y los `11` checkpoints históricos | Autorización expresa del propietario tras su revisión |
