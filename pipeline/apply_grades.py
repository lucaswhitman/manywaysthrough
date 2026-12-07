"""Merge reviewed grades into data/map.json.

    python3 pipeline/apply_grades.py                    # efficacy: show what would change
    python3 pipeline/apply_grades.py --write            # efficacy: apply
    python3 pipeline/apply_grades.py --claims [--write] # mechanism claims, from evidence/claim-grades.json
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP = ROOT / "data" / "map.json"
claims = "--claims" in sys.argv
table, key, src = ("claims", "mechanism", "claim-grades.json") if claims else ("efficacy", "condition", "grades.json")

data = json.loads(MAP.read_text())
grades = {(g["modality"], g[key]): g for g in json.loads((ROOT / "evidence" / src).read_text())}
ref = lambda s: f"{s['title'].rstrip('.')}. {s['journal']} {s['year']}" + (f". doi:{s['doi']}" if s.get("doi") else f". PMID {s['pmid']}")

changed = 0
for e in data[table]:
    g = grades.get((e["modality"], e[key]))
    if not g:
        continue
    if g["grade"] != e["evidence"]:
        changed += 1
        print(f"{e['modality']:20} {e[key]:22} {e['evidence']:>12} -> {g['grade']:<12} ({g['confidence']})")
    e.update(evidence=g["grade"], note=g["reason"], refs=[ref(s) for s in g["sources"]], sourced=True, confidence=g["confidence"])

print(f"{len(grades)} graded, {changed} grade changes")
if "--write" in sys.argv:
    MAP.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print("written")
