# F12.5 · reproducibilidad sondas

Se recuperaron work/f124/run.ps1 y compose.yaml, work/f124/bff.cjs y work/f121/visual.cjs del espacio de auditoría externo. Se compararon con scripts/frontend-testing.ps1 e infrastructure/docker/compose.audit.yaml. El arnés integrado reutiliza esos archivos y selecciona un bloque libre mediante AuditBlock. La copia de Compose se genera bajo el directorio privado del clon. No se conserva un segundo Compose con rutas absolutas.

scripts/audit-f12.ps1 selecciona únicamente Regression y Audit. Exige clon limpio y proyecto libre al iniciar. El inicializador genera credenciales sintéticas y controla nombres, rutas de trabajo de contenedores, etiquetas de volúmenes, redes internas, montajes, puertos y destino de datos. scripts/f12-bff.cjs y scripts/f12-visual.cjs exigen testing y modo deshabilitado. Reciben la cuenta del seed por montaje de solo lectura. La sonda de navegador falla si falta una página, falla un control o hay respuestas administrativas inesperadas.

La primera tentativa falló antes de crear recursos por colisión de Block y block en PowerShell. Se cambió el parámetro a SubnetId y se inició otro clon desde cero. No se modificó lógica de aplicación. No usar estos scripts en el perfil habitual.

