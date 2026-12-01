#!/usr/bin/env python3
"""Query OSV for the CycloneDX runtime SBOM. Network failures are failures."""
import datetime
import json
from pathlib import Path
import sys
import urllib.request

root = Path(__file__).resolve().parents[1]
bom = json.loads((root / "backend/target/bom.json").read_text())
packages = [c for c in bom["components"] if c.get("purl", "").startswith("pkg:maven/")]
queries = [
    {"package": {"ecosystem": "Maven", "name": c["group"] + ":" + c["name"]},
     "version": c["version"]}
    for c in packages
]
request = urllib.request.Request(
    "https://api.osv.dev/v1/querybatch",
    data=json.dumps({"queries": queries}).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(request, timeout=90) as response:
    result = json.load(response)
findings = [
    {"purl": c["purl"], "vulns": r["vulns"]}
    for c, r in zip(packages, result["results"])
    if r.get("vulns")
]
review = json.loads((root / "backend/dependency-review.json").read_text())
assessments = {(r["purl"], r["id"]): r for r in review["notApplicable"]}
unreviewed = []
for finding in findings:
    for vulnerability in finding["vulns"]:
        assessment = assessments.get((finding["purl"], vulnerability["id"]))
        if assessment:
            vulnerability["assessment"] = assessment["reason"]
            vulnerability["status"] = "NOT_APPLICABLE_TO_CURRENT_CODE"
        else:
            unreviewed.append({"purl": finding["purl"], "id": vulnerability["id"]})
report = {
    "consultedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "source": "https://api.osv.dev/v1/querybatch",
    "scope": "Maven runtime SBOM; excludes OS, JDK, build plugins and legacy Node",
    "componentsQueried": len(packages),
    "findings": findings,
    "unreviewedFindings": unreviewed,
}
output = root / "backend/target/evidence/dependency-audit.json"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(report, indent=2) + "\n")
print(json.dumps(report, indent=2))
sys.exit(1 if unreviewed else 0)
