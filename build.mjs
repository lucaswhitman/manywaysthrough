// Builds dist/: copies the hand-written site, then generates a plain HTML page for every
// condition, therapy, practice and mechanism in data/map.json, plus a guide index and sitemap.
// These pages work without JavaScript, so search engines and link previews can read them.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync } from 'node:fs';
import { STIRRING } from './recommend.js';

const SITE = 'https://manywaysthrough.com';
const data = JSON.parse(readFileSync('data/map.json', 'utf8'));
const { conditions, mechanisms, modalities, claims, efficacy, targets, practices } = data;
const byId = Object.fromEntries([...conditions, ...mechanisms, ...modalities, ...practices].map(x => [x.id, x]));

// ---------- copy the hand-written site
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/data', { recursive: true });
for (const f of ['index.html', 'path.html', 'about.html', 'icon.svg', 'favicon.ico', 'apple-touch-icon.png', 'og.png', 'theme.css', 'sky.js', 'recommend.js', 'robots.txt']) cpSync(f, `dist/${f}`);
for (const d of ['fonts', 'vendor', 'audio']) cpSync(d, `dist/${d}`, { recursive: true });
cpSync('data/map.json', 'dist/data/map.json');

// ---------- helpers (kept in step with index.html)
const GRADES = ['supported', 'mixed', 'preliminary', 'untested', 'contradicted'];
const LIT = { supported: 4, mixed: 3, preliminary: 2, untested: 1, contradicted: 4 };
const TRADITION = {
  clinical: '#7fb2ff', contemplative: '#f2b46b', philosophical: '#b79cff', religious: '#f08db5',
  community: '#6fd3c1', 'body-based': '#8fd07a', experimental: '#c3cdd8', emerging: '#e6e36a', indigenous: '#d9a06b',
};
const CAUTION_IF = { crisis: "If you're in crisis", trauma: "If you've lived through trauma", psychosis: 'If you or close family have had psychosis or bipolar disorder', substance: 'If drinking or drug use is a struggle' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s[0].toUpperCase() + s.slice(1);
const byGrade = (a, b) => GRADES.indexOf(a.evidence) - GRADES.indexOf(b.evidence);
const meter = g => `<span class="meter ${g}">${[1, 2, 3, 4].map(i => `<i class="${i <= LIT[g] ? 'lit' : ''}"></i>`).join('')}<span>${g}</span></span>`;
const trad = t => `<span class="trad" style="background:${TRADITION[t]}"></span>`;
const clip = (s, n = 158) => s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 1)) + '…';
const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);

const url = { condition: id => `/help/${id}`, modality: id => `/therapy/${id}`, practice: id => `/practice/${id}`, mechanism: id => `/change/${id}` };
const kind = id => conditions.some(x => x.id === id) ? 'condition' : modalities.some(x => x.id === id) ? 'modality' : mechanisms.some(x => x.id === id) ? 'mechanism' : 'practice';
const a = (id, label = byId[id].name || byId[id].title) => `<a href="${url[kind(id)](id)}">${esc(label)}</a>`;
const note = x => x.note ? `<p class="note">${esc(x.note)}${x.confidence === 'low' ? ' <b>Low confidence, awaiting human review.</b>' : ''}</p>` : '';
const refs = r => r?.length ? `<p class="refs">${r.map(esc).join('; ')}</p>` : '';
const row = (head, body) => `<div class="row"><div class="row-head">${head}</div>${body}</div>`;
const practiceRows = ps => ps.map(p => row(`${a(p.id)}<span class="note">${p.minutes} min</span>`, `<p class="note">${esc(p.why)}</p>`)).join('');

function page({ path, title, desc, h1, kicker = '', body }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Many Ways Through">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#163160" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#f2f5f9" media="(prefers-color-scheme: light)">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/newsreader.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/theme.css">
<style>
  body { min-height: 100vh; }
  nav { position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: baseline; gap: 20px; padding: 24px 28px; flex-wrap: wrap; }
  nav .mark { font: 400 24px var(--serif); text-decoration: none; }
  nav .links { display: flex; gap: 22px; flex-wrap: wrap; font: 500 14px var(--sans); }
  nav .links a { color: var(--ink-soft); text-decoration: none; }
  nav .links a:hover { color: var(--ink); }
  nav .links .help { color: var(--sun); }
  main { position: relative; z-index: 1; max-width: 720px; margin: 0 auto; padding: 4vh 24px 96px; }
  h1 { font: 400 clamp(34px, 5vw, 50px)/1.08 var(--serif); letter-spacing: -.015em; margin: 0 0 12px; }
  .kicker { font: 400 14px var(--sans); color: var(--ink-soft); margin: 0 0 20px; }
  .lede { font: 400 21px/1.5 var(--serif); margin: 0 0 12px; }
  h2 { font: 400 28px/1.15 var(--serif); margin: 52px 0 6px; letter-spacing: -.01em; }
  p, li { font: 400 18px/1.62 var(--serif); }
  .row p, .row li { margin: 6px 0 0; }
  .row p.note { font: 400 15px/1.55 var(--sans); }
  .row p.refs { font: 400 12.5px/1.45 var(--sans); overflow-wrap: anywhere; }
  a { color: var(--ink); text-decoration-color: var(--ink-faint); text-underline-offset: 3px; }
  a:hover { text-decoration-color: var(--sun); }
  .row { padding: 16px 0; border-top: 1px solid var(--rule); }
  .row-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font: 500 17px var(--sans); }
  .jargon { font-style: italic; color: var(--ink-soft); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px 18px; font: 500 16px var(--sans); }
  .cta { display: flex; flex-wrap: wrap; gap: 14px 22px; align-items: center; margin: 28px 0 0; font: 500 15px var(--sans); }
  .btn { display: inline-block; padding: 11px 20px; border: 1px solid var(--sun); border-radius: 999px; color: var(--sun); text-decoration: none; }
  .btn:hover { background: var(--sun); color: var(--ground-deep); }
  ol.steps li { margin: 10px 0; }
  .caution { font-size: 16px; }
  footer { position: relative; z-index: 1; max-width: 720px; margin: 0 auto; padding: 0 24px 64px; font: 400 13.5px/1.6 var(--sans); color: var(--ink-faint); }
  footer a { color: var(--ink-soft); }
  @media (max-width: 720px) { nav { padding: 18px 16px; } main { padding: 2vh 16px 72px; } footer { padding: 0 16px 48px; } }
</style>
</head>
<body>
<canvas id="sky" aria-hidden="true"></canvas>
<nav>
  <a class="mark" href="/">Many Ways Through</a>
  <div class="links"><a href="/path">Find your path</a><a href="/">The map</a><a href="/guide">Browse</a><a class="help" href="/about#crisis">Need help now?</a></div>
</nav>
<main>
<h1>${esc(h1)}</h1>
${kicker ? `<p class="kicker">${kicker}</p>` : ''}
${body}
</main>
<footer>
  <p>If you're thinking about ending your life or hurting yourself, call or text <a href="tel:988">988</a> in the US, or find a free line at <a href="https://findahelpline.com" rel="noopener">findahelpline.com</a>.</p>
  <p>This is a guide, not a diagnosis or a substitute for care. Evidence grades were assigned by an AI model from published research abstracts and haven't been reviewed by a clinician. <a href="/about">About and limits</a></p>
  <p>Free, with no ads. If it helped, you can <a href="https://ko-fi.com/tideglass" target="_blank" rel="noopener">support it on Ko-fi</a>.</p>
</footer>
<script src="/sky.js"></script>
</body>
</html>
`;
}

const pages = [];
const emit = (p, html) => { pages.push(p); mkdirSync(`dist${p.slice(0, p.lastIndexOf('/'))}`, { recursive: true }); writeFileSync(`dist${p}.html`, html); };

// ---------- conditions
for (const c of conditions) {
  const levers = targets.filter(t => t.condition === c.id).map(t => byId[t.mechanism]);
  const helps = efficacy.filter(e => e.condition === c.id).sort(byGrade);
  const gentle = ['ptsd', 'complex-trauma'].includes(c.id);
  const ps = practices.filter(p => levers.some(l => l.id === p.mechanism) && !(gentle && STIRRING.has(p.mechanism))).slice(0, 6);
  const top = helps.filter(e => e.evidence === 'supported').map(e => byId[e.modality].name);
  emit(url.condition(c.id), page({
    path: url.condition(c.id),
    title: `${c.name}: what helps, ranked by evidence`,
    desc: clip(`“${c.plain}” ${top.length ? `Best supported: ${list(top.slice(0, 3))}.` : ''} Every approach graded by the research, plus small practices to try today.`),
    h1: c.name,
    kicker: `“${esc(c.plain)}”`,
    body: `<p class="lede">${esc(c.description)}</p>
<div class="cta"><a class="btn" href="/path">Find your path</a><a href="/#${c.id}">See it on the map</a></div>
<h2>How it can change</h2>
<p>These are the processes the research and the traditions point to for easing it.</p>
<div class="chips">${levers.map(m => a(m.id)).join('')}</div>
<h2>What helps, strongest evidence first</h2>
${helps.map(e => row(`${a(e.modality)}${meter(e.evidence)}`, note(e) + refs(e.refs))).join('')}
${ps.length ? `<h2>Try something today</h2>${gentle ? '<p>Gentle, grounding practices. Deeper work with painful memories belongs with a trained therapist.</p>' : ''}${practiceRows(ps)}` : ''}`,
  }));
}

// ---------- therapies
for (const m of modalities) {
  const es = efficacy.filter(e => e.modality === m.id).sort(byGrade);
  const cs = claims.filter(c => c.modality === m.id).sort(byGrade);
  const ps = practices.filter(p => p.from === m.id);
  const best = es.filter(e => ['supported', 'mixed'].includes(e.evidence)).map(e => byId[e.condition].name.toLowerCase());
  emit(url.modality(m.id), page({
    path: url.modality(m.id),
    title: `${m.name}: does it work, and for what?`,
    desc: clip(`${m.summary} ${best.length ? `Evidence for ${list(best.slice(0, 3))}.` : ''}`),
    h1: m.name,
    kicker: `${trad(m.tradition)}${cap(m.tradition)}, ${esc(m.era)}`,
    body: `<p class="lede">${esc(m.summary)}</p>
${m.cautions.map(c => `<p class="caution">${c.if ? `<b>${CAUTION_IF[c.if]}:</b> ` : ''}${esc(c.text)}</p>`).join('')}
<div class="cta">${m.find ? `<a class="btn" href="${esc(m.find)}" rel="noopener">${m.fit.how.includes('pro') ? 'Find a practitioner' : 'Get started'}</a>` : ''}<a href="/#${m.id}">See it on the map</a></div>
${ps.length ? `<h2>Try it yourself</h2>${practiceRows(ps)}` : ''}
<h2>Does it help?</h2>
<p>How strong the evidence is that it helps each kind of suffering. <a href="/about">How grades work</a></p>
${es.length ? es.map(e => row(`${a(e.condition)}${meter(e.evidence)}`, note(e) + refs(e.refs))).join('') : '<p class="note">No outcome data recorded yet.</p>'}
<h2>How it says it works</h2>
<p>What the tradition claims is changing, and whether studies show it actually works that way.</p>
${cs.map(c => row(`${a(c.mechanism)}${meter(c.evidence)}`, `<p class="jargon">“${esc(c.jargon)}”</p><p>${esc(c.claim)}</p>${note(c)}${refs(c.refs)}`)).join('')}`,
  }));
}

// ---------- practices
for (const p of practices) {
  const from = byId[p.from], mech = byId[p.mechanism];
  emit(url.practice(p.id), page({
    path: url.practice(p.id),
    title: `${p.title}: a ${p.minutes}-minute practice`,
    desc: clip(`A ${p.minutes}-minute guided practice from ${from.name}. ${p.why}`),
    h1: p.title,
    kicker: `${p.minutes} minutes, from ${a(from.id)}. Works through ${a(mech.id, mech.name.toLowerCase())}.`,
    body: `<p class="lede">${esc(p.why)}</p>
<div class="cta"><a class="btn" href="/path?practice=${p.id}">Start the guided version</a></div>
<h2>How to do it</h2>
<ol class="steps">${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
${p.tips?.length ? `<h2>Tips</h2><ul>${p.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
${p.stop_if ? `<h2>When to stop</h2><p class="caution">${esc(p.stop_if)}</p>` : ''}
${p.refs?.length ? `<h2>Research</h2>${p.refs.map(r => `<p class="note">${esc(r)}</p>`).join('')}` : ''}
<h2>Related</h2>
<div class="chips">${practices.filter(x => x.id !== p.id && x.mechanism === p.mechanism).map(x => a(x.id)).join('')}</div>`,
  }));
}

// ---------- mechanisms
for (const m of mechanisms) {
  const conds = targets.filter(t => t.mechanism === m.id).map(t => byId[t.condition]);
  const cs = claims.filter(c => c.mechanism === m.id).sort(byGrade);
  const ps = practices.filter(p => p.mechanism === m.id);
  emit(url.mechanism(m.id), page({
    path: url.mechanism(m.id),
    title: `${m.name}: one way change happens, across ${new Set(cs.map(c => byId[c.modality].tradition)).size} traditions`,
    desc: clip(`${m.description} Which therapies and traditions use it, what the evidence says, and practices to try.`),
    h1: m.name,
    kicker: `Called on by ${cs.length} practices`,
    body: `<p class="lede">${esc(m.description)}</p>
<div class="cta"><a href="/#${m.id}">See it on the map</a></div>
${conds.length ? `<h2>Can help with</h2><div class="chips">${conds.map(c => a(c.id)).join('')}</div>` : ''}
${ps.length ? `<h2>Try it yourself</h2>${practiceRows(ps)}` : ''}
<h2>Called by many names</h2>
<p>Each tradition has its own word for this. The grade answers: does the practice actually work through this process?</p>
${cs.map(c => row(`${a(c.modality)}${meter(c.evidence)}`, `<p class="jargon">“${esc(c.jargon)}”</p><p>${esc(c.claim)}</p>${note(c)}${refs(c.refs)}`)).join('')}`,
  }));
}

// ---------- guide index
const sorted = (xs, k = 'name') => [...xs].sort((x, y) => x[k].localeCompare(y[k]));
emit('/guide', page({
  path: '/guide',
  title: 'Browse every kind of suffering, therapy and practice',
  desc: `${conditions.length} kinds of suffering, ${modalities.length} therapies and traditions, and ${practices.length} practices you can try today, each graded by the research.`,
  h1: 'Browse everything',
  body: `<p class="lede">Every kind of suffering, way of changing, therapy and practice on the map, each with its own page.</p>
<h2>What hurts</h2><div class="chips">${sorted(conditions).map(c => a(c.id)).join('')}</div>
<h2>How change happens</h2><div class="chips">${sorted(mechanisms).map(m => a(m.id)).join('')}</div>
<h2>What people do</h2><div class="chips">${sorted(modalities).map(m => a(m.id)).join('')}</div>
<h2>Practices to try</h2><div class="chips">${sorted(practices, 'title').map(p => a(p.id)).join('')}</div>`,
}));

// ---------- sitemap
const all = ['/', '/path', '/about', ...pages];
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${all.map(p => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`built ${pages.length} pages`);
