#!/usr/bin/env python3
"""Export sanitized, reviewable evidence from a successful local/CI build."""
import datetime
import hashlib
import json
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
target = root / "backend/target"
evidence = root / "docs/evidencias"
contracts = root / "docs/contratos"
evidence.mkdir(parents=True, exist_ok=True)

def write(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n")

suites = []
for folder in ("surefire-reports", "failsafe-reports"):
    for file in sorted((target / folder).glob("TEST-*.xml")):
        suite = ET.parse(file).getroot()
        record = {key: suite.attrib[key] for key in ("name", "tests", "failures", "errors", "skipped", "time")}
        record["cases"] = [
            {"name": case.attrib["name"], "seconds": case.attrib.get("time", "0")}
            for case in suite.findall("testcase")
        ]
        assert all(int(record[k]) == 0 for k in ("failures", "errors", "skipped")), record
        suites.append(record)
assert len(suites) == 2, "Expected both unit and integration suites"
coverage = ET.parse(target / "site/jacoco/jacoco.xml").getroot()
counters = {
    c.attrib["type"]: {"covered": int(c.attrib["covered"]), "missed": int(c.attrib["missed"])}
    for c in coverage.findall("counter")
}
inputs = sorted((root / "backend/src").rglob("*")) + [root / "backend/pom.xml"]
source_hashes = {
    str(p.relative_to(root)): hashlib.sha256(p.read_bytes()).hexdigest()
    for p in inputs if p.is_file()
}
summary = {
    "exportedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "environment": "Java 21; PostgreSQL 17.7-alpine via Testcontainers; real HTTP and sessions",
    "mockedIntegration": "SecurityDelivery only; SMTP provider not exercised",
    "suites": suites,
    "totals": {k: sum(int(s[k]) for s in suites) for k in ("tests", "failures", "errors", "skipped")},
    "jacoco": counters,
    "sourceSha256": source_hashes,
}
write(evidence / "test-summary.json", summary)

spec = json.loads((target / "evidence/openapi.json").read_text())
spec["servers"] = [{"url": "/", "description": "Same-origin deployment; generated test port removed"}]
write(contracts / "openapi.json", spec)
anonymous = {"/api/auth/" + a for a in (
    "csrf", "login", "admin/login", "register", "forgot-password",
    "reset-password", "activate", "confirm-email")}
lines = [
    "# Inventário de endpoints",
    "",
    "Gerado por `scripts/export-backend-evidence.py` do OpenAPI obtido por HTTP na suíte.",
    "Permissões efetivas em `SecurityConfig`; CSRF obrigatório nas mutações, inclusive anônimas.",
    "Requests/responses detalhados em [API_SPRING_BOOT.md](API_SPRING_BOOT.md) e [openapi.json](openapi.json).",
    "",
    "| Método | Rota | Acesso | Request/schema | Sucesso |",
    "|---|---|---|---|---|",
]
operations = 0
for path, item in sorted(spec["paths"].items()):
    for method, op in sorted(item.items()):
        if method not in ("get", "post", "put", "patch", "delete"):
            continue
        operations += 1
        access = ("ADMIN" if path.startswith("/api/admin/") else
                  "ALUNO" if path.startswith("/api/me") else
                  "Público" if path.startswith("/api/public/") or path in anonymous else
                  "Autenticado")
        content = op.get("requestBody", {}).get("content", {})
        schema = next(iter(content.values()), {}).get("schema", {})
        request = schema.get("$ref", "").rsplit("/", 1)[-1] or ("multipart" if content else "—")
        responses = ", ".join(s for s in op.get("responses", {}) if s.startswith("2"))
        lines.append(f"| {method.upper()} | `{path}` | {access} | {request} | {responses} |")
lines += ["", f"Total: **{operations} operações**. Health operacional: `GET /actuator/health` (fora do OpenAPI).", ""]
(contracts / "ENDPOINTS.md").write_text("\n".join(lines))
for name in ("dependency-audit.json", "operations.json"):
    source = target / "evidence" / name
    if source.exists():
        shutil.copyfile(source, evidence / name)
shutil.copyfile(target / "bom.json", evidence / "sbom.cdx.json")
line = counters["LINE"]
print(json.dumps({
    "tests": summary["totals"], "operations": operations,
    "lineCoverage": f'{line["covered"]}/{line["covered"] + line["missed"]}',
}, indent=2))
