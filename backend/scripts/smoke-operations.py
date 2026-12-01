#!/usr/bin/env python3
"""Exercise deployment roles, Flyway, bootstrap, backup and restore in a NEW container."""
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import tempfile
import time
import urllib.request

root = Path(__file__).resolve().parents[1]
env = os.environ.copy()
env["POSTGRES_PASSWORD"] = secrets.token_urlsafe(32)
name = "fitness-ops-" + secrets.token_hex(5)
api = None
checks = []

def run(args, *, extra=None, text=None, cwd=root):
    return subprocess.run(
        args, input=text, text=True, check=True, capture_output=True,
        env=env | (extra or {}), cwd=cwd,
    ).stdout.strip()

try:
    run(["docker", "run", "-d", "--name", name, "-e", "POSTGRES_PASSWORD",
         "-p", "127.0.0.1::5432", "postgres:17.7-alpine"])
    port = run(["docker", "port", name, "5432/tcp"]).rsplit(":", 1)[1]
    env.update(PGHOST="127.0.0.1", PGPORT=port, PGUSER="postgres",
               PGPASSWORD=env["POSTGRES_PASSWORD"])
    for _ in range(60):
        try:
            run(["psql", "-d", "postgres", "-Atc", "SELECT 1"])
            break
        except subprocess.CalledProcessError:
            time.sleep(0.5)
    else:
        raise RuntimeError("Temporary PostgreSQL did not become ready")
    run(["createdb", "imperio_fitness"])
    env["PGDATABASE"] = "imperio_fitness"
    run(["psql", "-v", "ON_ERROR_STOP=1", "-f", str(root / "scripts/deploy/database-roles.sql")])
    # Random ephemeral passwords are sent on stdin, never command arguments.
    app_password, migrator_password = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    run(["psql", "-v", "ON_ERROR_STOP=1"], text=(
        f"ALTER ROLE fitness_app PASSWORD '{app_password}';\n"
        f"ALTER ROLE fitness_migrator PASSWORD '{migrator_password}';\n"))
    jdbc = f"jdbc:postgresql://127.0.0.1:{port}/imperio_fitness"
    migration_env = {
        "DB_URL": jdbc + "?options=-c%20role%3Dfitness_owner",
        "DB_USER": "fitness_migrator", "DB_PASSWORD": migrator_password,
    }
    print(run(["./mvnw", "-B", "-ntp", "flyway:migrate", "flyway:validate"],
              extra=migration_env, cwd=root / "backend"))
    run(["psql", "-v", "ON_ERROR_STOP=1", "-f", str(root / "scripts/deploy/database-grants.sql")],
        extra={"PGUSER": "fitness_migrator", "PGPASSWORD": migrator_password,
               "PGOPTIONS": "-c role=fitness_owner"})
    assert run(["psql", "-Atc",
                "SELECT count(*) FROM fitness.flyway_schema_history WHERE success AND version IS NOT NULL"]) == "7"
    assert run(["psql", "-Atc",
                "SELECT count(*) FROM pg_tables WHERE schemaname='fitness' AND tableowner<>'fitness_owner'"]) == "0"
    checks.append("Seven migrations as NOINHERIT migrator SET ROLE owner; all tables owned by owner")
    with tempfile.TemporaryDirectory(prefix="fitness-ops-", dir=os.environ.get("TMPDIR")) as temp:
        temp = Path(temp)
        uploads = temp / "uploads"
        uploads.mkdir()
        (uploads / "backup-probe.txt").write_text("ephemeral backup probe\n")
        password_file = temp / "bootstrap.secret"
        password_file.write_text(secrets.token_urlsafe(24))
        password_file.chmod(0o600)
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            api_port = sock.getsockname()[1]
        app_env = env | {
            "DB_URL": jdbc, "DB_USER": "fitness_app", "DB_PASSWORD": app_password,
            "SPRING_PROFILES_ACTIVE": "prod", "FLYWAY_ENABLED": "false",
            "PUBLIC_ORIGIN": "https://fitness.example.test", "COOKIE_SECURE": "true",
            "MEDIA_DIR": str(uploads), "OPENAPI_ENABLED": "false", "PORT": str(api_port),
            "APP_BOOTSTRAP_ADMIN": "true", "BOOTSTRAP_ADMIN_EMAIL": "admin@example.test",
            "BOOTSTRAP_ADMIN_NAME": "Administrador de Teste",
            "BOOTSTRAP_ADMIN_PASSWORD_FILE": str(password_file),
        }
        with (temp / "api.log").open("w") as log:
            api = subprocess.Popen(
                ["java", "-jar", str(root / "backend/target/fitness-api-1.0.0-SNAPSHOT.jar")],
                env=app_env, cwd=temp, stdout=log, stderr=subprocess.STDOUT)
            for _ in range(90):
                if api.poll() is not None:
                    raise RuntimeError((temp / "api.log").read_text())
                try:
                    with urllib.request.urlopen(f"http://127.0.0.1:{api_port}/actuator/health", timeout=2) as r:
                        if json.load(r)["status"] == "UP":
                            break
                except (OSError, ValueError):
                    pass
                time.sleep(0.5)
            else:
                raise RuntimeError("API health timeout")
            with urllib.request.urlopen(f"http://127.0.0.1:{api_port}/api/auth/csrf") as r:
                assert "Secure" in r.headers["Set-Cookie"]
                assert "HttpOnly" in r.headers["Set-Cookie"]
                assert json.load(r)["token"]
            # ApplicationRunner runs after the HTTP server starts accepting health requests.
            for _ in range(40):
                if run(["psql", "-Atc", "SELECT count(*) FROM fitness.usuario WHERE papel='ADMIN'"]) == "1":
                    break
                if api.poll() is not None:
                    raise RuntimeError((temp / "api.log").read_text())
                time.sleep(0.25)
            else:
                raise RuntimeError("Bootstrap did not finish: " + (temp / "api.log").read_text())
            assert run(["psql", "-Atc", "SELECT count(*) FROM fitness.auditoria WHERE acao='BOOTSTRAP'"]) == "1"
            checks.append("Production-profile JAR boots as restricted fitness_app; bootstrap audited; session cookie Secure/HttpOnly")
            api.terminate()
            api.wait(timeout=45)
            api = None
        run(["bash", str(root / "scripts/backup-fitness.sh")], extra={
            "BACKUP_DIR": str(temp / "backups"), "MEDIA_DIR": str(uploads)})
        backup = next((temp / "backups").iterdir())
        restore_db = "fitness_restore_" + secrets.token_hex(4)
        print(run(["bash", str(root / "scripts/restore-fitness-test.sh")], extra={
            "BACKUP_PATH": str(backup), "RESTORE_DATABASE": restore_db,
            "RESTORE_MEDIA_DIR": str(temp / "restored-uploads")}))
        assert (temp / "restored-uploads/backup-probe.txt").read_bytes() == (uploads / "backup-probe.txt").read_bytes()
        assert run(["psql", "-d", restore_db, "-Atc",
                    "SELECT count(*) FROM fitness.auditoria WHERE acao='BOOTSTRAP'"]) == "1"
        checks.append("pg_dump, upload archive, SHA-256 verification and isolated pg_restore preserve data and files")
    report = {"environment": "ephemeral Docker PostgreSQL 17.7 on local macOS; not Debian VM",
              "checks": checks, "result": "PASS"}
    output = root / "backend/target/evidence/operations.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
finally:
    if api is not None:
        api.terminate()
        api.wait(timeout=45)
    run(["docker", "rm", "-f", name])
