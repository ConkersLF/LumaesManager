# Checkpoint local reproducible (`Sección 8`)

Con autorización expresa del propietario y previa verificación automática de exclusiones (`FORBIDDEN_IN_STAGED=0`), se consolidaron en un commit local reproducible sobre `main` los avances acumulados posteriores a `49421b6`:

- **Rama:** `main` (`## main...origin/main [ahead 1]`, sin `git push`).
- **Commit generado:** `110c4276b17b1087a5c5a6d20b6079addfa19112` (`feat(commercial): consolidar remediacion OAuth y cierre transaccional F10.2B.3B.3C`).
- **Hash del árbol (`HEAD^{tree}`):** `e7f346be754885374382631ff9ca840c8063a093`.
- **Checkpoints históricos preservados (`11/11`):** intactos (`checkpoint-f10-2b-prepublicacion-comercial` en `d663dafeca42dd5b4b6214a7779bf5c6a30de5d3` y los `10` restantes).

## Archivos incluidos (`194` archivos agregados explícitamente)

- **`infrastructure/commercial/` (`7`):** `admin.cjs`, `common.cjs`, `egress.cjs`, `oauth.cjs`, `scope-policy.cjs`, `scope-review.cjs`, `server.cjs`.
- **`infrastructure/docker/` (`3`):** `compose.commercial.identity-3c.yaml`, `compose.commercial.identity-3c.review.yaml`, `compose.commercial.close-3c.yaml`.
- **`scripts/` (`7`):** `commercial-control.ps1`, `commercial-provision.ps1`, `commercial-backup.ps1`, `verify-identity-3c.cjs`, `lab-close-3c.cjs`, `lab-close-3c.yaml`, `run-close-3c.ps1`.
- **`apps/api/test/` (`4`):** `commercial-environment.test.ts`, `oauth-granular-audit-3c.test.ts`, `oauth-candidate-audit-3c.test.ts`, `oauth-close-audit-3c.test.ts`.
- **Documentación y expedientes saneados (`173`):** `CHANGELOG.md`, `docs/{HANDOFF,PROJECT_STATUS,ROADMAP,SECURITY,TESTING}.md`, `preparacion-3c.md`, `auditoria-independiente-3c/`, `remediacion-auditoria-3c/`, `f10-2b-3b-3c-desbloqueo-oauth/` (incluidas `remediacion-final/`, `preparacion-operativa/`, `correccion-cierre-transaccional/` y `auditoria-independiente/`).

## Exclusiones comprobadas y estado posterior

- Excluidos `0` secretos, `.env*`, `.local/`, `*.box`, `*.tar`, `*.bundle`, `*.key`, `*.pem`, `*.crt`, `*.cer`, `admin.private.json`, `tunnel.json`, `*KeyLumaes*` y `/docs/auditoria/intercambio/*.zip` (reglas verificadas en [`.gitignore`](../../../../../.gitignore)).
- Estado tras el commit antes de redactar esta entrega: árbol de trabajo limpio (`110c427`).
