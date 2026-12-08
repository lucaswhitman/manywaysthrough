# Many Ways Through

https://manywaysthrough.com

A map of every way humans have tried to relieve suffering (clinical, contemplative, philosophical, religious, indigenous, emerging). Each one is reduced to the change mechanisms it claims and graded against the evidence.

## Run the map
```
python3 -m http.server   # then open http://localhost:8000
python3 check.py         # validate data/map.json after editing it
```
The map reads left to right: **what hurts → how change happens → what people do.** Line brightness = strength of evidence. Mechanism size = how many separate traditions claim it. Click a node for details; press Esc or click empty space to go back. Views are deep-linkable, e.g. `#anxious-attachment`.

## Deploy
Cloudflare Workers static assets, built from `main` on every push: build command `npm run build`, deploy command `npx wrangler deploy`. `build.mjs` copies the public files into `dist/` and generates a plain HTML page for every condition (`/help/…`), therapy (`/therapy/…`), practice (`/practice/…`) and mechanism (`/change/…`), plus `/guide` and `sitemap.xml`, so search engines can read them without JavaScript. `wrangler.jsonc` publishes only `dist/` at manywaysthrough.com and www. Run `npm test` before pushing.

## Path finder: `path.html`
A guided intake for the person who is suffering. It covers a crisis check, what's weighing on them, severity, safety flags and preferences. It returns what seems to be going on, two practices to try today, ranked paths, and paths to approach with care. Ranking lives in `recommend.js`; run its tests with `node test_recommend.mjs`. Results are encoded in the URL, so nothing leaves the browser.

**Practices:** `practices` in map.json holds 44 self-guided practices, 2–3 per mechanism, each from a different tradition. The guided player (`path.html?practice=<id>`) steps through each one, with a breathing pacer or timer where useful, and logs distress before and after to localStorage. People flagged for trauma or crisis are never featured practices that stir up memories or strong feelings.

## Data: `data/map.json`
Two separate questions are graded separately:
- `efficacy`: modality × condition. *Does it help?* (outcome evidence)
- `claims`: modality → mechanism. *Does it work the way it says?* (process / mediation evidence), with the tradition's own `jargon`

Plus `conditions`, `mechanisms` (the shared vocabulary), `modalities` (each with a `tradition`), and `targets` (condition → the mechanisms that can ease it).

This one file is the source of truth for the web page, for summaries, and later for model and voice queries.

## Plan
**Phase A: claims map (now).** Seed modalities and mechanisms from model knowledge plus founding texts. Iterate on the vocabulary until mappings feel right. Status: draft v1, 16 conditions, 17 mechanisms and 34 modalities.

**Phase B: evidence layer (done, model-graded).** `python3 pipeline/fetch_pubmed.py [claims]` pulls PubMed candidates; agents grade against `pipeline/RUBRIC.md` / `CLAIMS_RUBRIC.md`; `pipeline/apply_grades.py [--claims] --write` merges. Original plan: Replace draft grades with sourced ones:
1. Systematic reviews and meta-analyses first (Cochrane, umbrella reviews, Metapsy). Single papers only to fill gaps.
2. Open access only (PMC OA, Unpaywall). Abstracts for a first pass. PDFs stay out of the repo.
3. Model-assisted extraction into `claims[].refs` with DOIs, hand-checking a sample.
4. Grade with GRADE-style criteria. Keep *untested* separate from *contradicted*.
5. Non-clinical traditions: primary texts and ethnography, not PubMed.

**Phase C: analysis.** Convergence across traditions, gaps (strong claims with no tests), and moderators (who responds to what). Test everything against the common-factors null hypothesis: alliance and expectancy may explain the convergence.

**Phase D: hypotheses and querying.** Generate testable predictions, and point a model at `map.json` for interactive and voice queries.

## Vocabulary prior art to align with
Process-Based Therapy (Hofmann & Hayes), Behaviour Change Technique Taxonomy / BCIO (Michie), RDoC (NIMH), common factors (Wampold).
