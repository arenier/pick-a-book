CREATE TABLE "sql_migrations_probe_lock_holder" AS
	SELECT "activity"."state" AS "state"
	FROM "pg_locks" AS "locks"
	JOIN "pg_stat_activity" AS "activity" USING ("pid")
	WHERE "locks"."locktype" = 'advisory'
		AND "locks"."granted"
		AND "locks"."objid" = (hashtext('pick-a-book/migrations')::bigint & 4294967295)::oid;
