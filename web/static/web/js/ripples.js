// Agua alrededor del cursor: anillos que se expanden y destellos que titilan.
// Las ondas también se comparten con el cielo (sky.js) para refractarlo.

const LIFE = 1800;

export function initRipples(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  const state = { list: [] };
  const glints = [];
  let dpr = 1, last = { x: -999, y: -999, t: 0 }, running = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
  }
  resize();
  addEventListener('resize', resize);
  if (reducedMotion) return state;

  function add(x, y) {
    const now = performance.now();
    const dist = Math.hypot(x - last.x, y - last.y);
    if (dist < 28 && now - last.t < 120) return;
    const s = Math.min(1, .35 + dist / 160);
    state.list.push({ x, y, t: now, s });
    if (state.list.length > 24) state.list.shift();
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * Math.PI * 2;
      glints.push({ x, y, a, d: 10 + Math.random() * 40, t: now + Math.random() * 300, life: 700 + Math.random() * 700, size: 2 + Math.random() * 4 });
    }
    if (glints.length > 140) glints.splice(0, glints.length - 140);
    last = { x, y, t: now };
    if (!running) { running = true; requestAnimationFrame(draw); }
  }
  addEventListener('pointermove', (e) => add(e.clientX, e.clientY), { passive: true });
  addEventListener('pointerdown', (e) => { last.t = 0; last.x = -999; add(e.clientX, e.clientY); }, { passive: true });

  function star(x, y, r, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, `rgba(255,250,240,${alpha})`);
    g.addColorStop(1, 'rgba(255,250,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    ctx.strokeStyle = `rgba(255,252,245,${alpha})`;
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.moveTo(x - r * 3, y); ctx.lineTo(x + r * 3, y);
    ctx.moveTo(x, y - r * 3); ctx.lineTo(x, y + r * 3);
    ctx.stroke();
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = 'lighter';

    state.list = state.list.filter((r) => now - r.t < LIFE);
    for (const r of state.list) {
      const k = (now - r.t) / LIFE;
      const ease = 1 - Math.pow(1 - k, 3);
      const fade = Math.pow(1 - k, 2) * r.s;
      for (let j = 0; j < 3; j++) {
        const rad = 6 + ease * (70 + j * 26) * (1 - j * .18);
        ctx.strokeStyle = `rgba(210,228,255,${fade * (.32 - j * .08)})`;
        ctx.lineWidth = 1.4 - j * .35;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, rad, rad * .92, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (let i = glints.length - 1; i >= 0; i--) {
      const g = glints[i];
      const k = (now - g.t) / g.life;
      if (k > 1) { glints.splice(i, 1); continue; }
      if (k < 0) continue;
      const d = g.d + k * 50;
      const tw = Math.sin(k * Math.PI) * (.6 + .4 * Math.sin(now / 40 + g.a * 9));
      star(g.x + Math.cos(g.a) * d, g.y + Math.sin(g.a) * d * .92, g.size * (1 - k * .5), tw * .7);
    }

    if (state.list.length || glints.length) requestAnimationFrame(draw);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }
  return state;
}
