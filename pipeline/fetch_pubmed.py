"""Fetch candidate evidence from PubMed for every efficacy row in data/map.json.

For each (modality, condition): top systematic reviews / meta-analyses plus top RCTs, with titles and
abstracts, saved to evidence/candidates/<modality>__<condition>.json. Free NCBI E-utilities, no key.

    python3 pipeline/fetch_pubmed.py            # all rows, skips ones already fetched
    python3 pipeline/fetch_pubmed.py emdr ptsd  # one row (refetches)
"""
import json, subprocess, sys, time, urllib.parse
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "evidence" / "candidates"
EUTILS = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/"

MODALITY = {
    "cbt": '"cognitive behavioral therapy"[tiab] OR "cognitive behavioural therapy"[tiab] OR "cognitive therapy"[tiab] OR CBT[tiab] OR "exposure and response prevention"[tiab] OR "behavioral couple therapy"[tiab]',
    "ba": '"behavioral activation"[tiab] OR "behavioural activation"[tiab]',
    "tf-cbt": '"prolonged exposure"[tiab] OR "cognitive processing therapy"[tiab] OR "trauma-focused cognitive"[tiab] OR "trauma-focused CBT"[tiab]',
    "emdr": 'EMDR[tiab] OR "eye movement desensitization"[tiab]',
    "act": '"acceptance and commitment therapy"[tiab]',
    "dbt": '"dialectical behavior therapy"[tiab] OR "dialectical behaviour therapy"[tiab]',
    "mbt": '"mentalization-based"[tiab] OR "mentalisation-based"[tiab] OR "mentalization based"[tiab]',
    "schema": '"schema therapy"[tiab]',
    "psychodynamic": 'psychodynamic[tiab] OR "transference-focused"[tiab]',
    "ipt": '"interpersonal psychotherapy"[tiab] OR "interpersonal therapy"[tiab]',
    "eft": '"emotionally focused"[tiab] OR "emotion-focused therapy"[tiab]',
    "mi": '"motivational interviewing"[tiab] OR "motivational enhancement"[tiab]',
    "cft": '"compassion-focused"[tiab] OR "compassion focused"[tiab] OR "compassion-based"[tiab]',
    "ifs": '"internal family systems"[tiab]',
    "coherence": '"coherence therapy"[tiab] OR "memory reconsolidation"[tiab]',
    "narrative-therapy": '"narrative therapy"[tiab]',
    "meaning-centered": '"meaning-centered"[tiab] OR "meaning-centred"[tiab] OR logotherapy[tiab]',
    "debriefing": '"psychological debriefing"[tiab] OR "critical incident stress debriefing"[tiab]',
    "mindfulness": 'mindfulness[tiab] OR MBSR[tiab] OR MBCT[tiab]',
    "metta": '"loving-kindness"[tiab] OR "loving kindness"[tiab] OR metta[tiab]',
    "buddhist-dharma": 'Buddhis*[tiab]',
    "yoga": 'yoga[tiab]',
    "breathwork": '"breathing exercise*"[tiab] OR "slow breathing"[tiab] OR "breathing training"[tiab] OR breathwork[tiab] OR pranayama[tiab] OR "resonance frequency"[tiab]',
    "stoicism": 'stoic*[tiab]',
    "theistic": '"religiously integrated"[tiab] OR "spiritually integrated"[tiab] OR prayer[tiab] OR "religious intervention*"[tiab] OR "spiritual intervention*"[tiab]',
    "confession": 'confession[tiab] OR "forgiveness intervention*"[tiab] OR "forgiveness therapy"[tiab]',
    "twelve-step": '"alcoholics anonymous"[tiab] OR "twelve-step"[tiab] OR "12-step"[tiab]',
    "peer-support": '"peer support"[tiab] OR "support group*"[tiab] OR "mutual aid"[tiab]',
    "somatic": '"somatic experiencing"[tiab] OR "body-oriented"[tiab] OR "body psychotherapy"[tiab]',
    "exercise": 'exercise[tiab] OR "physical activity"[tiab]',
    "expressive-writing": '"expressive writing"[tiab] OR "written emotional disclosure"[tiab]',
    "security-priming": '"security priming"[tiab] OR "attachment security priming"[tiab]',
    "psychedelic": 'psilocybin[tiab] OR MDMA[tiab] OR psychedelic*[tiab] OR ayahuasca[tiab]',
    "shamanic": 'shaman*[tiab] OR "traditional healing"[tiab] OR "indigenous healing"[tiab] OR "traditional healer*"[tiab]',
}
CONDITION = {
    "depression": 'depress*[tiab]',
    "gad": '"generalized anxiety"[tiab] OR "generalised anxiety"[tiab] OR worry[tiab] OR "anxiety disorder*"[tiab]',
    "social-anxiety": '"social anxiety"[tiab] OR "social phobia"[tiab]',
    "panic": 'panic[tiab]',
    "ptsd": 'PTSD[tiab] OR posttraumatic[tiab] OR "post-traumatic"[tiab]',
    "complex-trauma": '"complex PTSD"[tiab] OR "complex posttraumatic"[tiab] OR "childhood abuse"[tiab] OR "childhood trauma"[tiab] OR "child abuse"[tiab]',
    "anxious-attachment": '"attachment anxiety"[tiab] OR "anxious attachment"[tiab] OR "attachment insecurity"[tiab] OR "adult attachment"[tiab] OR "fear of abandonment"[tiab]',
    "dysregulation": '"borderline personality"[tiab] OR "emotion dysregulation"[tiab] OR "emotional dysregulation"[tiab]',
    "shame": 'shame[tiab] OR "self-criticism"[tiab] OR "self-critical"[tiab]',
    "grief": 'grief[tiab] OR bereave*[tiab]',
    "addiction": '"substance use"[tiab] OR alcohol*[tiab] OR addict*[tiab]',
    "ocd": 'obsessive-compulsive[tiab] OR OCD[tiab]',
    "existential": '"existential distress"[tiab] OR demoralization[tiab] OR "meaning in life"[tiab] OR "spiritual well-being"[tiab] OR "death anxiety"[tiab] OR existential[tiab]',
    "stress": 'burnout[tiab] OR "perceived stress"[tiab] OR "psychological stress"[tiab] OR "occupational stress"[tiab]',
    "relationship": '"couple therapy"[tiab] OR "couples therapy"[tiab] OR marital[tiab] OR "relationship distress"[tiab] OR "relationship satisfaction"[tiab]',
    "loneliness": 'loneliness[tiab] OR "social isolation"[tiab]',
}
REVIEWS = '(meta-analysis[pt] OR systematic review[pt] OR "meta-analysis"[ti] OR "systematic review"[ti])'
RCTS = 'randomized controlled trial[pt]'


def get(endpoint, **params):
    # curl, not urllib: curl uses the macOS keychain, which trusts this network's TLS proxy; Python's bundle doesn't.
    params["tool"] = "manywaysthrough"
    url = EUTILS + endpoint + "?" + urllib.parse.urlencode(params)
    for attempt in range(4):
        r = subprocess.run(["curl", "-sf", "--max-time", "30", url], capture_output=True)
        time.sleep(0.4)  # NCBI allows 3 requests/second without a key
        if r.returncode == 0:
            return r.stdout
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"PubMed request failed: {url}")


def search(term, n):
    res = json.loads(get("esearch.fcgi", db="pubmed", term=term, retmax=n, sort="relevance", retmode="json"))["esearchresult"]
    return int(res["count"]), res["idlist"]


def fetch(pmids):
    if not pmids:
        return []
    root = ET.fromstring(get("efetch.fcgi", db="pubmed", id=",".join(pmids), retmode="xml"))
    out = []
    for art in root.iter("PubmedArticle"):
        a = art.find("MedlineCitation/Article")
        text = lambda el: "".join(el.itertext()).strip() if el is not None else ""
        parts = [(p.get("Label") or "", text(p)) for p in a.findall("Abstract/AbstractText")]
        doi = art.find("PubmedData/ArticleIdList/ArticleId[@IdType='doi']")
        out.append({
            "pmid": text(art.find("MedlineCitation/PMID")),
            "title": text(a.find("ArticleTitle")),
            "journal": text(a.find("Journal/ISOAbbreviation")) or text(a.find("Journal/Title")),
            "year": text(a.find("Journal/JournalIssue/PubDate/Year")) or text(a.find("Journal/JournalIssue/PubDate/MedlineDate"))[:4],
            "doi": text(doi),
            "types": [text(t) for t in a.findall("PublicationTypeList/PublicationType")],
            "abstract": "\n".join(f"{l}: {t}" if l else t for l, t in parts),
        })
    return out


def run(mod, cond):
    base = f"({MODALITY[mod]}) AND ({CONDITION[cond]})"
    review_count, review_ids = search(f"{base} AND {REVIEWS}", 5)
    rct_count, rct_ids = search(f"{base} AND {RCTS}", 3)
    rec = {"modality": mod, "condition": cond, "query": base,
           "review_count": review_count, "rct_count": rct_count,
           "reviews": fetch(review_ids), "rcts": fetch(rct_ids)}
    (OUT / f"{mod}__{cond}.json").write_text(json.dumps(rec, indent=1, ensure_ascii=False))
    return review_count, rct_count


MECHANISM = {
    "secure-base": '"attachment security"[tiab] OR "attachment anxiety"[tiab] OR "attachment avoidance"[tiab] OR "secure base"[tiab] OR "felt security"[tiab] OR "therapeutic alliance"[tiab] OR "working alliance"[tiab]',
    "reconsolidation": 'reconsolidation[tiab] OR "memory updating"[tiab] OR "prediction error"[tiab]',
    "mentalizing": 'mentaliz*[tiab] OR mentalis*[tiab] OR "reflective functioning"[tiab] OR "reflective function"[tiab]',
    "emotion-regulation": '"emotion regulation"[tiab] OR "emotional regulation"[tiab] OR "emotion dysregulation"[tiab] OR "skills use"[tiab] OR "distress tolerance"[tiab]',
    "self-compassion": '"self-compassion"[tiab] OR "self-criticism"[tiab] OR "self-kindness"[tiab]',
    "decentering": 'decentering[tiab] OR defusion[tiab] OR "psychological flexibility"[tiab] OR "metacognitive awareness"[tiab]',
    "exposure": 'habituation[tiab] OR "inhibitory learning"[tiab] OR "fear extinction"[tiab] OR "expectancy violation"[tiab] OR exposure[tiab]',
    "belief-restructuring": '"cognitive change"[tiab] OR "dysfunctional attitudes"[tiab] OR "negative cognitions"[tiab] OR "maladaptive beliefs"[tiab] OR "cognitive restructuring"[tiab] OR "posttraumatic cognitions"[tiab] OR schema*[tiab]',
    "interoception": 'interocept*[tiab] OR "heart rate variability"[tiab] OR vagal[tiab] OR autonomic[tiab] OR "body awareness"[tiab]',
    "non-clinging": 'nonattachment[tiab] OR "non-attachment"[tiab] OR craving[tiab] OR acceptance[tiab]',
    "transcendent-frame": '"mystical experience"[tiab] OR spiritual*[tiab] OR "self-transcendence"[tiab] OR "meaning in life"[tiab]',
    "behavioral-activation": 'activation[tiab] OR "environmental reward"[tiab] OR reward[tiab] OR "pleasant activities"[tiab]',
    "values-action": 'values[tiab] OR "valued living"[tiab] OR "committed action"[tiab]',
    "motivation": '"change talk"[tiab] OR ambivalence[tiab] OR "readiness to change"[tiab] OR "motivation to change"[tiab]',
    "narrative": 'narrative*[tiab] OR "meaning-making"[tiab] OR "meaning making"[tiab] OR linguistic[tiab] OR "cognitive processing words"[tiab]',
    "social-connection": '"social support"[tiab] OR "social network"[tiab] OR "social connectedness"[tiab] OR belonging[tiab] OR loneliness[tiab]',
    "emotional-processing": '"emotional processing"[tiab] OR "emotional arousal"[tiab] OR "emotional expression"[tiab] OR "affect experiencing"[tiab] OR experiencing[tiab]',
}
PROCESS = '(mediat*[tiab] OR mechanism*[tiab] OR "process of change"[tiab] OR "change process*"[tiab] OR "mechanisms of change"[tiab])'
CLAIMS_OUT = ROOT / "evidence" / "claim-candidates"


def run_claim(mod, mech):
    """Process evidence: does this practice work *through* this mechanism? Looks for mediation / mechanism studies."""
    base = f"({MODALITY[mod]}) AND ({MECHANISM[mech]}) AND {PROCESS}"
    count, ids = search(base, 6)
    rec = {"modality": mod, "mechanism": mech, "query": base, "count": count, "studies": fetch(ids)}
    (CLAIMS_OUT / f"{mod}__{mech}.json").write_text(json.dumps(rec, indent=1, ensure_ascii=False))
    return count


if __name__ == "__main__":
    data = json.loads((ROOT / "data" / "map.json").read_text())
    if sys.argv[1:2] == ["claims"]:  # python3 pipeline/fetch_pubmed.py claims
        CLAIMS_OUT.mkdir(parents=True, exist_ok=True)
        for c in data["claims"]:
            if not (CLAIMS_OUT / f"{c['modality']}__{c['mechanism']}.json").exists():
                print(f"{c['modality']:20} {c['mechanism']:22} studies={run_claim(c['modality'], c['mechanism'])}", flush=True)
        sys.exit()
    OUT.mkdir(parents=True, exist_ok=True)
    rows = [(sys.argv[1], sys.argv[2])] if len(sys.argv) == 3 else [(e["modality"], e["condition"]) for e in data["efficacy"]]
    for mod, cond in rows:
        if len(sys.argv) != 3 and (OUT / f"{mod}__{cond}.json").exists():
            continue
        rc, tc = run(mod, cond)
        print(f"{mod:20} {cond:20} reviews={rc:<6} rcts={tc}", flush=True)
