"""Merge reviewed grades from evidence/grades.json into data/map.json efficacy rows.

    python3 pipeline/apply_grades.py          # show what would change
    python3 pipeline/apply_grades.py --write  # apply it
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP = ROOT / "data" / "map.json"
data = json.loads(MAP.read_text())
grades = {(g["modality"], g["condition"]): g for g in json.loads((ROOT / "evidence" / "grades.json").read_text())}
ref = lambda s: f"{s['title'].rstrip('.')}. {s['journal']} {s['year']}" + (f". doi:{s['doi']}" if s.get("doi") else f". PMID {s['pmid']}")

changed = 0
for e in data["efficacy"]:
    g = grades.get((e["modality"], e["condition"]))
    if not g:
        continue
    if g["grade"] != e["evidence"]:
        changed += 1
        print(f"{e['modality']:20} {e['condition']:20} {e['evidence']:>12} -> {g['grade']:<12} ({g['confidence']})")
    e.update(evidence=g["grade"], note=g["reason"], refs=[ref(s) for s in g["sources"]], sourced=True, confidence=g["confidence"])

print(f"{len(grades)} graded, {changed} grade changes")
if "--write" in sys.argv:
    MAP.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
    print("written")
