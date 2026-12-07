// node test_recommend.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recommend, levers, pickPractices } from './recommend.js';

const data = JSON.parse(readFileSync(new URL('./data/map.json', import.meta.url)));
const base = { c: [], crisis: false, sev: 1, flags: [], how: [], sp: 'any', cost: 2 };
const ids = r => r.recs.map(x => x.m.id);

// Contradicted practices never get recommended.
const ptsd = recommend(data, { ...base, c: ['ptsd'] });
assert.ok(!ids(ptsd).includes('debriefing'));
assert.ok(ptsd.avoided.some(x => x.m.id === 'debriefing'));

// Psychosis history filters out psychedelics; crisis does too.
assert.ok(ids(recommend(data, { ...base, c: ['depression'] }, 99)).includes('psychedelic'));
assert.ok(!ids(recommend(data, { ...base, c: ['depression'], flags: ['psychosis'] }, 99)).includes('psychedelic'));
assert.ok(!ids(recommend(data, { ...base, c: ['depression'], crisis: true }, 99)).includes('psychedelic'));

// Choosing PTSD turns on trauma cautions (mindfulness).
const mind = recommend(data, { ...base, c: ['ptsd'] }, 99).recs.find(x => x.m.id === 'mindfulness');
assert.ok(mind.cautions.length > 0);

// A secular preference pushes spiritual paths below secular ones.
const sec = ids(recommend(data, { ...base, c: ['addiction'], sp: 'no' }, 99));
assert.ok(sec.indexOf('twelve-step') > sec.indexOf('mi'));

// Supported evidence beats preliminary when preferences are neutral.
const dep = ids(recommend(data, { ...base, c: ['depression'] }, 99));
assert.ok(dep.indexOf('cbt') < dep.indexOf('metta'));

// Levers: shared mechanisms rank first.
const lv = levers(data, { ...base, c: ['anxious-attachment', 'shame'] }, []);
assert.equal(lv[0].shared, 2);

// Practices: secular preference excludes spiritual sources; trauma/crisis never features memory or feeling work.
const STIRRING = ['reconsolidation', 'exposure', 'emotional-processing', 'narrative'];
const spiritual = new Set(data.modalities.filter(m => m.fit?.spiritual).map(m => m.id));
for (const extra of [{ sp: 'no' }, { crisis: true }, { c: ['ptsd', 'grief'] }]) {
  const a = { ...base, c: ['anxious-attachment', 'grief'], ...extra };
  const { recs } = recommend(data, a);
  const { featured, groups } = pickPractices(data, a, levers(data, a, recs), recs);
  assert.equal(featured.length, 2);
  if (a.sp === 'no') assert.ok(groups.every(g => g.practices.every(p => !spiritual.has(p.from))));
  if (a.crisis || a.c.includes('ptsd')) assert.ok(featured.every(p => !STIRRING.includes(p.mechanism)));
}

console.log('ok');
