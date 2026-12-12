# Migración F07

Se añadió packages/database/prisma/migrations/202612120002_fixture_inbox/migration.sql. Las siete migraciones anteriores y el lockfile se conservaron. La nueva migración crea FixtureInbox, FixtureEffect, restricciones e índice. No convierte datos comerciales ni modifica IncomingEvent.

- lumaf07d y lumaf07z. Despliegue limpio de ocho migraciones, seguido de seed.
- lumaf07e. Primer despliegue limitado mediante un montaje de solo lectura de las siete migraciones previas. Tras el seed se retiró el montaje auxiliar y se aplicó solamente 202612120002_fixture_inbox. Se verificaron siete y ocho migraciones finalizadas respectivamente y una huella de fila completa SaleOrder idéntica antes y después.
- No se migró la instalación habitual. Ante fallo de despliegue futuro, detener recepción y consumidores, preservar obligaciones y diagnosticar antes de aplicar otro cambio. La restauración y el tratamiento de eventos posteriores requieren validación y autorización separadas.
