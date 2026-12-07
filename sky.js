// A faint living sky behind every page: twinkling points and slow drifting light, like a cyanotype exposure.
// Static when reduced motion is requested; pauses itself when the tab is hidden (rAF).
(() => {
  const c = document.getElementById('sky');
  if (!c) return;
  const ctx = c.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, stars, glows;
  const ink = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#eef3fa';
  const rgb = hex => { const n = parseInt(hex.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };

  function setup() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr;
    stars = Array.from({ length: Math.round(innerWidth * innerHeight / 9000) }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.1 + .3) * dpr,
      a: Math.random() * .5 + .1, f: Math.random() * .0012 + .0003, p: Math.random() * 6.3,
    }));
    glows = Array.from({ length: 4 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, r: (260 + Math.random() * 260) * dpr,
      vx: (Math.random() - .5) * .06 * dpr, vy: (Math.random() - .5) * .05 * dpr, a: .035 + i * .008,
    }));
  }

  function draw(t) {
    const [r, g, b] = rgb(ink());
    ctx.clearRect(0, 0, W, H);
    for (const o of glows) {
      if (!still) { o.x = (o.x + o.vx + W) % W; o.y = (o.y + o.vy + H) % H; }
      const grad = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
      grad.addColorStop(0, `rgba(${r},${g},${b},${o.a})`); grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad; ctx.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
    }
    for (const s of stars) {
      const a = still ? s.a : s.a * (.55 + .45 * Math.sin(t * s.f + s.p));
      ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    if (!still) requestAnimationFrame(draw);
  }

  setup(); requestAnimationFrame(draw);
  addEventListener('resize', () => { setup(); if (still) draw(0); });
})();
