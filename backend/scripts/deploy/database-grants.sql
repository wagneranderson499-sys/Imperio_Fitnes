-- Execute as fitness_owner after every migration. Never grant schema DDL to fitness_app.
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA fitness TO fitness_app;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA fitness TO fitness_app;
REVOKE ALL ON fitness.flyway_schema_history FROM fitness_app;
REVOKE UPDATE,DELETE,TRUNCATE ON fitness.auditoria FROM fitness_app;
REVOKE UPDATE,DELETE,TRUNCATE ON fitness.historico_publicacao FROM fitness_app;
REVOKE UPDATE,DELETE,TRUNCATE ON fitness.pagamento FROM fitness_app;
REVOKE UPDATE,DELETE,TRUNCATE ON fitness.tentativa_entrega FROM fitness_app;
REVOKE UPDATE,DELETE,TRUNCATE ON fitness.acesso_catraca FROM fitness_app;
