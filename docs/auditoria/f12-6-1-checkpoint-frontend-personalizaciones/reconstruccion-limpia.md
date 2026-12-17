# F12.6.1 · reconstruccion limpia

Dos clones independientes mediante git clone --no-hardlinks. El primero ejecutó el árbol candidato en Docker Desktop con contenedores Linux, Node 24 y pnpm con --frozen-lockfile y dependencias estrictas. PostgreSQL 18 bookworm, Redis 7.4 alpine, WireMock 3.13.2, OAuth ficticio y navegador Chromium. Se requiere acceso a imágenes y paquetes o sus cachés. No se copió node_modules, configuración privada, volumen ni perfil del propietario.

En un bloque libre, ejecutar con PowerShell 7 scripts/audit-f12.ps1 por fase con -SubnetId 135. Orden y tiempos en resultados-pruebas. La red privada contiene API, web, worker y dependencias. No reutilizar un bloque ocupado. El segundo clon empleó scripts/audit-f12-launch.ps1 para adaptar exclusivamente la prueba del lanzador. La recuperación partió después del respaldo de esa instalación nueva. Reconstruir Git por sí solo nunca restituye datos cifrados.

