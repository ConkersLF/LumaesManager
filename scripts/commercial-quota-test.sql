\set ON_ERROR_STOP on
\pset format unaligned
\pset tuples_only on

CREATE ROLE panel; CREATE ROLE oauth; CREATE ROLE intake; CREATE ROLE audit; CREATE ROLE archive;
\i /c/schema.sql
INSERT INTO installation(singleton,version,id,app,seller,marker,lab,mode,vault_kid,checksum)
VALUES(true,1,'11111111-2222-3333-4444-555555555555','1932960715884204','1','m',false,'PREPARACION','k1','x');
\i /c/guard.sql

-- Same preserve() must result when the idempotent upgrade script is applied on top (upgrade path).
CREATE TEMP TABLE def_before AS SELECT md5(pg_get_functiondef('public.preserve(int,text,text,text,text,text,text,text,int,text)'::regprocedure)) h;
\i /c/guard_v2.sql
SELECT 'UPGRADE_PRESERVE_IDENTICAL=' || (((SELECT h FROM def_before) = md5(pg_get_functiondef('public.preserve(int,text,text,text,text,text,text,text,int,text)'::regprocedure)))::text);

CREATE FUNCTION pg_temp.try(t text, r text, e text, m text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE dup boolean;
BEGIN
  dup := public.preserve(1, t, r, e, repeat('a',40), '2026-12-17T10:00:00Z', m, '2026-12-17T10:00:01Z', 1, 'commercial:production');
  RETURN CASE WHEN dup THEN 'ok-duplicate' ELSE 'ok-new' END;
EXCEPTION WHEN OTHERS THEN RETURN 'err:' || SQLERRM;
END $$;

CREATE FUNCTION pg_temp.mib() RETURNS numeric LANGUAGE sql AS $$ SELECT round(pg_total_relation_size('public.notices')/1048576.0, 2) $$;

CREATE FUNCTION pg_temp.fill(prefix text, n int, why text, ln int DEFAULT 180) RETURNS void LANGUAGE sql AS $$
  INSERT INTO public.notices(generation,topic,resource,event,action,scope,reported,attempts,sent,reason)
  SELECT 1,'orders_v2', lpad(prefix||i::text, ln, 'r'), 'src:'||lpad(i::text,124,'e'), repeat('a',40),
         repeat('s',64), repeat('p',60), 9999, repeat('t',60), why
  FROM generate_series(1,n) i
$$;

\echo CONSTANTES: 33554432 B = 32 MiB; 100663296 B = 96 MiB (NO 100); 268435456 B = 256 MiB
\echo
\echo == ESCENARIO 1: crecimiento canonico legitimo por encima de los umbrales antiguos (32 y 96 MiB) ==
SELECT pg_temp.fill('c1_', 100000, 'unverified');
SELECT 'canonico_filas=' || count(*) || ' tabla_MiB=' || pg_temp.mib() FROM public.notices;
SELECT 'missing-id nuevo con tabla >96MiB  -> ' || pg_temp.try('orders_v2','/orders/910001','local:legit-1','missing-id');
SELECT 'variant nuevo con tabla >96MiB     -> ' || pg_temp.try('orders_v2','/orders/910002/x','var:legit-1','variant');
SELECT 'canonico nuevo                      -> ' || pg_temp.try('orders_v2','/orders/910003','src:legit-1','unverified');
\echo (esperado: ok-new en los tres; con la logica anterior los dos primeros devolvian capacity_*)

TRUNCATE public.notices;

\echo
\echo == ESCENARIO 2: tope independiente missing-id (20 000 filas, peor caso de longitud) ==
SELECT 'antes_MiB=' || pg_temp.mib();
SELECT pg_temp.fill('m_', 20000, 'missing-id');
SELECT 'despues_MiB=' || pg_temp.mib() || ' filas_missing=' || (SELECT count(*) FROM public.notices WHERE reason='missing-id');
SELECT 'missing-id nuevo (tope)            -> ' || pg_temp.try('orders_v2','/orders/920001','local:flood-1','missing-id');
SELECT 'missing-id DUPLICADO existente     -> ' || pg_temp.try('orders_v2', lpad('m_1', 180, 'r'), 'src:'||lpad('1',124,'e'), 'missing-id');
SELECT 'variant nuevo (otra clase)         -> ' || pg_temp.try('orders_v2','/orders/920002/x','var:flood-2','variant');
SELECT 'canonico nuevo (otra clase)        -> ' || pg_temp.try('orders_v2','/orders/920003','src:flood-3','unverified');

\echo
\echo == ESCENARIO 3: tope independiente variant (45 000 filas, peor caso, acumulando Scenario 2) ==
SELECT 'antes_MiB=' || pg_temp.mib();
SELECT pg_temp.fill('v_', 45000 - (SELECT count(*) FROM public.notices WHERE reason='variant')::int, 'variant');
SELECT 'despues_MiB=' || pg_temp.mib() || ' filas_variant=' || (SELECT count(*) FROM public.notices WHERE reason='variant');
SELECT 'variant nuevo (tope)               -> ' || pg_temp.try('orders_v2','/orders/930001/x','var:flood-4','variant');
SELECT 'variant DUPLICADO existente        -> ' || pg_temp.try('orders_v2', lpad('v_1', 180, 'r'), 'src:'||lpad('1',124,'e'), 'variant');
SELECT 'canonico nuevo (otra clase)        -> ' || pg_temp.try('orders_v2','/orders/930002','src:flood-5','unverified');

SET ROLE intake;
SELECT 'EXECUTE nuevo como rol intake (antes 256 MiB) -> ' || public.preserve(1,'orders_v2','/orders/950001','src:role-1','a','2026-12-17T10:00:00Z','unverified','2026-12-17T10:00:01Z',1,'commercial:production');
RESET ROLE;

\echo
\echo == MEDICION DE PEOR CASO POR FILA (incluye indices) Y RESERVA CANONICA REAL ==
SELECT 'bytes_por_fila_peor_caso_aprox=' || round((pg_total_relation_size('public.notices')::numeric) / (SELECT count(*) FROM public.notices), 0);
SELECT 'abuso_maximo_MiB=' || pg_temp.mib() || ' reserva_restante_para_256_MiB=' || round(256.0 - pg_temp.mib(), 2);

\echo
\echo == ESCENARIO 4: llenado hasta techo global 256 MiB encima de cuotas de abuso saturadas ==
DO $$
DECLARE k int := 0;
BEGIN
  WHILE pg_total_relation_size('public.notices') < 268435456 LOOP
    k := k + 1;
    PERFORM pg_temp.fill('z'||k||'_', 5000, 'unverified');
  END LOOP;
END $$;
SELECT 'tabla_MiB=' || pg_temp.mib() || ' (>=256 => lleno) canonico_filas=' || (SELECT count(*) FROM public.notices WHERE reason='unverified');
SELECT 'canonico nuevo (lleno)             -> ' || pg_temp.try('orders_v2','/orders/940001','src:fab-1','unverified');
SELECT 'missing-id nuevo (lleno)           -> ' || pg_temp.try('orders_v2','/orders/940002','local:fab-2','missing-id');
SELECT 'canonico DUPLICADO (lleno)         -> ' || pg_temp.try('orders_v2', lpad('z1_1', 180, 'r'), 'src:'||lpad('1',124,'e'), 'unverified');

\echo
\echo == RESUMEN MATEMATICO ==
WITH t AS (
  SELECT
    (SELECT count(*) FROM public.notices WHERE reason='missing-id') AS mi,
    (SELECT count(*) FROM public.notices WHERE reason='variant') AS va,
    pg_total_relation_size('public.notices') AS bytes,
    (SELECT count(*) FROM public.notices) AS total
), p AS (SELECT bytes::numeric/total AS per_row FROM t)
SELECT 'peor_caso_missing_MiB=' || round(20000*per_row/1048576,1) ||
       ' peor_caso_variant_MiB=' || round(45000*per_row/1048576,1) ||
       ' reserva_canonica_MiB=' || round(256 - (20000+45000)*per_row/1048576,1) ||
       ' (techo 256 - missing - variant, asumiendo todas las filas de peor caso)'
FROM p;

SET ROLE intake;
SELECT 'EXECUTE duplicado como rol intake (con 256 MiB llenos) -> ' || public.preserve(1,'orders_v2', lpad('z1_1', 180, 'r'), 'src:'||lpad('1',124,'e'), repeat('a',40), '2026-12-17T10:00:00Z', 'unverified', '2026-12-17T10:00:01Z', 1, 'commercial:production');
RESET ROLE;
