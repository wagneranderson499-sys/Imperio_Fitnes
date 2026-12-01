-- Execute once as PostgreSQL DBA against a NEW, confirmed target database.
-- No passwords in this file. Use interactive psql \password afterwards.
-- Existing roles/databases must be inspected; these CREATE commands fail safely if present.
CREATE ROLE fitness_owner NOLOGIN;
CREATE ROLE fitness_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT fitness_owner TO fitness_migrator;
CREATE ROLE fitness_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;

-- Run the following in imperio_fitness (created separately by DBA).
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA fitness AUTHORIZATION fitness_owner;
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
GRANT USAGE ON SCHEMA fitness TO fitness_app;
ALTER ROLE fitness_app IN DATABASE imperio_fitness SET search_path=fitness,public;
ALTER ROLE fitness_migrator IN DATABASE imperio_fitness SET search_path=fitness,public;
ALTER DEFAULT PRIVILEGES FOR ROLE fitness_owner IN SCHEMA fitness
 GRANT SELECT,INSERT,UPDATE,DELETE ON TABLES TO fitness_app;
ALTER DEFAULT PRIVILEGES FOR ROLE fitness_owner IN SCHEMA fitness
 GRANT USAGE,SELECT ON SEQUENCES TO fitness_app;
-- Migrator must SET ROLE fitness_owner (PGOPTIONS or JDBC options) before migration.
