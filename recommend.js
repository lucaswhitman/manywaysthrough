// Turns intake answers into ranked paths. Pure: used by path.html and test_recommend.mjs.
// answers: { c: [conditionIds], crisis: bool, sev: 0-3, flags: ['psychosis'|'recent'|'substance'],
//            how: ['self'|'pro'|'group'], sp: 'yes'|'no'|'any', cost: 0-2 }

const WEIGHT = { supported: 4, mixed: 2.5, preliminary: 1.5, untested: 0.5 };

export function intakeFlags(a) {
  const f = new Set(a.flags);
  if (a.crisis) f.add('crisis');
  if (f.has('recent') || a.c.some(c => c === 'ptsd' || c === 'complex-trauma')) f.add('trauma');
  return f;
}

// ponytail: hand-tuned weights, not learned. Replace with outcome data once tracking exists (v2).
export function recommend(data, a, limit = 6) {
  const flags = intakeFlags(a);
  const recs = [], avoided = [];
  for (const m of data.modalities) {
    if (!m.fit) continue;
    const ev = data.efficacy.filter(e => e.modality === m.id && a.c.includes(e.condition));
    if (!ev.length) continue;
    const hits = (m.cautions || []).filter(c => !c.if || flags.has(c.if));
    const harm = ev.find(e => e.evidence === 'contradicted');
    const block = hits.find(c => c.level === 'avoid') || (harm && { text: harm.note || 'The evidence suggests it can do harm here.' });
    if (block) { avoided.push({ m, reason: block.text }); continue; }

    const how = m.fit.how.filter(h => a.how.includes(h));
    let score = ev.reduce((s, e) => s + WEIGHT[e.evidence], 0);
    if (how.length) score += 1.5;
    if (m.fit.spiritual) score += a.sp === 'yes' ? 1 : a.sp === 'no' ? -4 : 0;
    if (m.fit.cost > a.cost) score -= 2;
    if (a.sev >= 2 && m.fit.how.includes('pro')) score += 1;
    recs.push({ m, ev, how, cautions: hits.filter(c => c.level === 'care'), score });
  }
  recs.sort((x, y) => y.score - x.score);
  return { recs: recs.slice(0, limit), avoided, flags };
}

// Practices that stir memories or strong feeling aren't featured for someone flagged for trauma or crisis.
// They still appear in the full list, each with its stop_if guidance.
export const STIRRING = new Set(['reconsolidation', 'exposure', 'emotional-processing', 'narrative']);
const GROUNDING = ['interoception', 'self-compassion', 'emotion-regulation'];

// Self-guided practices for the top levers. Prefers practices from recommended paths, respects a secular preference.
export function pickPractices(data, a, lv, recs) {
  const flags = intakeFlags(a);
  const gentle = flags.has('trauma') || flags.has('crisis');
  const spiritual = id => data.modalities.find(m => m.id === id)?.fit?.spiritual;
  const recIds = new Set(recs.map(r => r.m.id));
  const score = p => (recIds.has(p.from) ? 2 : 0) + (spiritual(p.from) && a.sp === 'yes' ? 1 : 0) - p.minutes / 100;
  const group = l => ({
    ...l,
    practices: data.practices.filter(p => p.mechanism === l.mech.id && !(a.sp === 'no' && spiritual(p.from)))
      .sort((x, y) => score(y) - score(x)),
  });
  const groups = lv.slice(0, 5).map(group).filter(g => g.practices.length);
  // Featured: best two levers that are safe for this person, falling back to grounding when few are.
  const grounding = GROUNDING.map(id => ({ mech: data.mechanisms.find(m => m.id === id), shared: 0 }));
  const featured = [...lv, ...grounding].map(group)
    .filter((g, i, all) => g.practices.length && !(gentle && STIRRING.has(g.mech.id)) && all.findIndex(x => x.mech.id === g.mech.id) === i)
    .slice(0, 2).reduce((picked, g) => [...picked, g.practices.find(p => !picked.some(q => q.from === p.from)) || g.practices[0]], []);
  return { featured, groups };
}

// Mechanisms behind the chosen conditions, strongest shared lever first.
export function levers(data, a, recs) {
  const count = {};
  for (const t of data.targets) if (a.c.includes(t.condition)) count[t.mechanism] = (count[t.mechanism] || 0) + 1;
  const recIds = new Set(recs.map(r => r.m.id));
  for (const c of data.claims) if (recIds.has(c.modality) && count[c.mechanism]) count[c.mechanism] += 0.25;
  return Object.entries(count).sort((x, y) => y[1] - x[1])
    .map(([id, n]) => ({ mech: data.mechanisms.find(m => m.id === id), shared: Math.floor(n) }));
}
