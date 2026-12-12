# Pendientes y límites

- R7 queda cerrado en el alcance de reconstrucción local del código y sus recursos simulados. El acceso a los registros de paquetes, imágenes y herramientas sigue siendo una dependencia para otras máquinas. No se evaluaron builds bit a bit idénticos ni otras plataformas.
- pnpm omitió el script de construcción de @scarf/scarf 1.4.0 según la política existente. No se habilitó. No impidió generar, compilar ni ejecutar pruebas.
- Las consultas HTTP de las vistas acreditan disponibilidad. No sustituyen una regresión visual interactiva. Las referencias visuales y las guías se revisaron para seguridad.
- Conservar los archivos de intercambio y capturas históricas fuera del commit. scripts/actualizar-lumaes.bat sigue local y sin seguimiento por la decisión de F02.1. El alcance futuro de .dockerignore se detalla en revision-final-seguridad.md. No se amplió.
- Los recursos de Docker del ensayo se retiraron después de validar. Se conserva el clon local desechable y la evidencia de trabajo fuera del repositorio. No son necesarios para recuperar el commit.
- El checkpoint no sustituye respaldos, secretos o datos operativos. Solo existe localmente. No se publicaron referencias ni se modificó el funcionamiento habitual. Los riesgos de integración real R2–R6 de F01 siguen fuera del alcance. F03 requiere autorización independiente.
