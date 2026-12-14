# Alta futura y prueba de reversión

MarketConnection conserva market_disabled. FixtureConnection y los registros de contrato siguen aislados. No se habilita ningún alta real. La propuesta ensayada crea tablas paralelas sin convertir filas. El vínculo se identifica por negocio, aplicación, vendedor y generación. Para el primer OAuth se debe registrar por separado la autorización previa del propietario y el vendedor esperado. Tras comprobar identidad, MLM y permisos, confirmar el consentimiento definitivo y habilitar únicamente las capacidades aprobadas. Cualquier discordancia obliga a descartar la vinculación y revocar el acceso.

El ensayo copia la estructura y filas de MarketConnection en tablas temporales de lumaaudit119. Los cuatro rechazos esperados son ausencia de consentimiento, sitio distinto, envío y generación ajena. El alta sintética queda pendiente y luego revocada. La comprobación final dio reverted=true y validated=1. No se ensayó un acceso productivo.

```sql
BEGIN;
DO $$ BEGIN
 IF current_database()<>'lumaes_test' OR NOT EXISTS
 (SELECT FROM pg_constraint WHERE conrelid='public."MarketConnection"'::regclass AND conname='market_disabled' AND convalidated)
 THEN RAISE EXCEPTION 'wrong target'; END IF;
END $$;
CREATE TEMP TABLE frozen (LIKE public."MarketConnection" INCLUDING ALL);
INSERT INTO frozen SELECT * FROM public."MarketConnection";
CREATE TEMP TABLE consent (
 business uuid NOT NULL, app bigint CHECK(app>0), seller bigint CHECK(seller>0),
 generation uuid NOT NULL, actor uuid NOT NULL, approved_at timestamptz NOT NULL,
 site text NOT NULL CHECK(site='MLM'), scope text NOT NULL CHECK(scope='read'),
 PRIMARY KEY(business,app,seller,generation));
CREATE TEMP TABLE enrollment (
 business uuid, app bigint, seller bigint, generation uuid,
 state text NOT NULL CHECK(state IN ('pending','verified','revoked')),
 PRIMARY KEY(business,app,seller,generation),
 FOREIGN KEY(business,app,seller,generation) REFERENCES consent);
CREATE TEMP TABLE capability (
 business uuid, app bigint, seller bigint, generation uuid, operation text CHECK(operation IN ('identity','orders')),
 PRIMARY KEY(business,app,seller,generation,operation),
 FOREIGN KEY(business,app,seller,generation) REFERENCES enrollment);
CREATE TEMP TABLE audit_entry (
 business uuid NOT NULL, app bigint NOT NULL, seller bigint NOT NULL, generation uuid NOT NULL,
 actor uuid NOT NULL, at_time timestamptz DEFAULT now(), action text NOT NULL,
 FOREIGN KEY(business,app,seller,generation) REFERENCES enrollment);
DO $$
DECLARE b uuid:=gen_random_uuid(); g uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
BEGIN
 BEGIN INSERT INTO enrollment VALUES(b,1,2,g,'pending'); RAISE EXCEPTION 'missing consent'; EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN INSERT INTO consent VALUES(b,1,2,g,a,now(),'OTHER','read'); RAISE EXCEPTION 'wrong site'; EXCEPTION WHEN check_violation THEN NULL; END;
 INSERT INTO consent VALUES(b,1,2,g,a,now(),'MLM','read');
 INSERT INTO enrollment VALUES(b,1,2,g,'pending');
 INSERT INTO audit_entry VALUES(b,1,2,g,a,now(),'created');
 INSERT INTO capability VALUES(b,1,2,g,'identity');
 BEGIN INSERT INTO capability VALUES(b,1,2,g,'send'); RAISE EXCEPTION 'write'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN INSERT INTO capability VALUES(b,1,2,gen_random_uuid(),'orders'); RAISE EXCEPTION 'generation'; EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 UPDATE enrollment SET state='revoked' WHERE generation=g;
 INSERT INTO audit_entry VALUES(b,1,2,g,a,now(),'revoked');
 IF EXISTS(SELECT FROM capability JOIN enrollment USING(business,app,seller,generation) WHERE state='verified') THEN RAISE EXCEPTION 'revoked'; END IF;
END $$;
ROLLBACK;
SELECT to_regclass('pg_temp.enrollment') IS NULL AS reverted, count(*) AS validated FROM pg_constraint
 WHERE conrelid='public."MarketConnection"'::regclass AND conname='market_disabled' AND convalidated;
```

Antes de migrar se requieren claves foráneas a negocio y actor, un registro de aplicación verificada, unicidad de generación vigente, transición de estados con bloqueo de fila, auditoría inmutable equivalente a MarketAudit y permisos SQL que impidan modificar el consentimiento. La consulta efectiva debe exigir estado verificado y consentimiento vigente. Separar credenciales cifradas y vincular por generación los ámbitos de SalesNotice, SalesOrder, SalesLine, SalesShipment, SalesEffect y SalesCursor. Nunca reutilizar un ámbito de prueba.

Para desvincular, cortar nuevas operaciones, invalidar versión y sesiones de flujo, revocar ante el proveedor, destruir material según retención y preservar la auditoría y obligaciones. Antes de confirmar DDL usar rollback. Después, bloquear los lectores nuevos y restaurar la versión anterior manteniendo en cuarentena los registros nuevos. Probar respaldo y recuperación antes de aprobar. Bloquea identidad persistente y todas las lecturas. Véase la matriz.
