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
pids = [p["id"] for p in d["practices"]]
errs += [f"duplicate practice id {i}" for i in {i for i in pids if pids.count(i) > 1}]
for p in d["practices"]:
    g = p.get("guide", {})
    if p["mechanism"] not in ids["mechanisms"] or p["from"] not in ids["modalities"] or not p.get("steps") or not p.get("why") \
            or g.get("type") not in ("steps", "breath", "timer") or (g["type"] != "steps" and not g.get("minutes")):
        errs.append(f"bad practice {p['id']}")
STIRRING = {"reconsolidation", "exposure", "emotional-processing", "narrative"}
errs += [f"practice {p['id']} stirs feelings but has no stop_if" for p in d["practices"] if p["mechanism"] in STIRRING and not p.get("stop_if")]
errs += [f"mechanism {m} has fewer than 2 practices" for m in ids["mechanisms"] if sum(p["mechanism"] == m for p in d["practices"]) < 2]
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
