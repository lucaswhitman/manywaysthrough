"""Sanity-check data/map.json: every reference resolves, every grade is on the scale, nothing orphaned."""
import json, sys

d = json.load(open("data/map.json"))
ids = {k: {x["id"] for x in d[k]} for k in ("conditions", "mechanisms", "modalities")}
grades = set(d["meta"]["evidence_scale"])
errs = []

for c in d["claims"]:
    if c["modality"] not in ids["modalities"] or c["mechanism"] not in ids["mechanisms"] or c["evidence"] not in grades:
        errs.append(f"bad claim {c}")
for t in d["targets"]:
    if t["condition"] not in ids["conditions"] or t["mechanism"] not in ids["mechanisms"]:
        errs.append(f"bad target {t}")
for e in d["efficacy"]:
    if e["modality"] not in ids["modalities"] or e["condition"] not in ids["conditions"] or e["evidence"] not in grades:
        errs.append(f"bad efficacy {e}")

FLAGS = {"crisis", "psychosis", "substance", "trauma"}  # intake flags path.html sets
errs += [f"condition {c['id']} missing plain" for c in d["conditions"] if not c.get("plain")]
errs += [f"mechanism {m['id']} missing try" for m in d["mechanisms"] if not m.get("try", {}).get("steps")]
for m in d["modalities"]:
    for c in m.get("cautions", []):
        if c["level"] not in ("avoid", "care") or c.get("if", "crisis") not in FLAGS:
            errs.append(f"bad caution on {m['id']}: {c}")

pairs =[(c["modality"], c["mechanism"]) for c in d["claims"]] + [(e["modality"], e["condition"]) for e in d["efficacy"]]
errs += [f"duplicate {p}" for p in {p for p in pairs if pairs.count(p) > 1}]
errs += [f"orphan modality {m}" for m in ids["modalities"] - {c["modality"] for c in d["claims"]}]
errs += [f"orphan mechanism {m}" for m in ids["mechanisms"] - {c["mechanism"] for c in d["claims"]}]
errs += [f"condition without targets {c}" for c in ids["conditions"] - {t["condition"] for t in d["targets"]}]

print(*errs, sep="\n") if errs else print(
    f"ok: {len(ids['conditions'])} conditions, {len(ids['mechanisms'])} mechanisms, "
    f"{len(ids['modalities'])} modalities, {len(d['claims'])} claims, {len(d['efficacy'])} efficacy rows")
sys.exit(bool(errs))
