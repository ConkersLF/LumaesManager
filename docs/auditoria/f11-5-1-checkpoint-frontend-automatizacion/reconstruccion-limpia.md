# F11.5.1 · reconstruccion limpia

git clone --no-local --no-hardlinks desde el repositorio local a work/f116/clone. El candidato proporcionó API, Web, Worker, contratos, proveedor privado HTTPS de loopback, simulador OAuth y scripts. Para la actualización se extrajo exclusivamente HEAD~ del historial del clon en work/f116/prev y se construyó lumaaudit125-old:test.

Se utilizó scripts/frontend-testing.ps1 con -Regression -Audit, copia externa para sustituir la subred y proyecto 119 por 125, apuntando al clon y a la copia correspondiente de compose.audit.yaml. Usar identificador libre para repetir. Secuencia init, build, comprobación offline de deps, database, preparación de trece migraciones y actualización según validacion-migraciones, services, test, scenarios, seed normal y sondas de navegador. Claves y credenciales de ensayo generadas en el clon. APP_ENV=testing, ML_MODE=disabled, commercial=false, automationAllowed=false. Las imágenes usan caché y pueden descargar dependencias durante build. Sin transporte comercial.

Los recorridos adicionales de Playwright, guiones de control y huellas de tablas quedaron en el espacio externo de auditoría. No forman parte del producto. El arnés scripts/catalog-check.cjs y Vitest se distribuyen en el commit.
