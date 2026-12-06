// Escenario del reproductor: tres viajes según el tempo y eventos según las frecuencias.
//   0 · lenta  → el mar a medianoche      (graves: rayos      · agudos: lluvia de meteoros)
//   1 · media  → estrellas y nebulosas    (graves: supernovas · agudos: lluvia de estrellas)
//   2 · rápida → el desierto y sus oasis  (graves: rayos      · agudos: llamaradas solares)
import { createQuad } from './gl.js';

const FRAG = `
uniform vec2 uRes;
uniform float uTime, uTravel, uScene, uFade, uBass, uMid, uHigh, uFlash, uFlare;

// ---------- El mar a medianoche ----------
float waves(vec2 p){
  float h = sin(p.x * 1.3 + p.y * .9 + uTime * 1.1) * .5
          + sin(-p.x * 2.1 + p.y * 1.7 + uTime * 1.6) * .25
          + (noise(p * vec2(1.5, 3.) + uTime * .3) - .5) * .8
          + (noise(p * vec2(4., 7.) - uTime * .5) - .5) * .3;
  return h * (.55 + uBass * .9);
}
vec3 sea(vec2 uv){
  float ar = uRes.x / uRes.y;
  vec2 mp = vec2(min(.32, ar * .26), .25);
  vec3 col;
  if (uv.y > 0.) {
    col = mix(vec3(.035, .06, .12), vec3(.004, .008, .025), smoothstep(0., .45, uv.y));
    float st = smoothstep(.0, .12, uv.y);
    col += starLayer(uv * 90., .04, .07, uTime) * .9 * st;
    col += starLayer(uv * 40. + 3., .03, .08, uTime) * .7 * st;
    float md = length(uv - mp);
    col += vec3(.12, .4, 1.) * exp(-md * 6.) * .3;
    float disc = smoothstep(.062, .057, md);
    col = mix(col, vec3(.93, .92, .88) * (.78 + .3 * fbm((uv - mp) * 26.)), disc);
    float cl = fbm(vec2(uv.x * 1.8 + uTime * .012, uv.y * 7.));
    col = mix(col, vec3(.015, .02, .045), smoothstep(.5, .78, cl) * .7 * (1. - disc * .6));
    col += vec3(.6, .65, .85) * uFlash * .45 * (.6 + cl);
  } else {
    float d = -uv.y + .0008;
    float z = .12 / d;
    vec2 w = vec2(uv.x * z * 1.2, z + uTravel);
    float e = .05, h0 = waves(w);
    vec2 n = vec2(waves(w + vec2(e, 0.)) - h0, waves(w + vec2(0., e)) - h0) / e;
    col = mix(vec3(.04, .07, .13), vec3(.003, .01, .025), smoothstep(0., .22, d));
    col += vec3(.05, .13, .3) * clamp(-n.y * .12, 0., 1.) * .7;
    float px = uv.x - mp.x + n.x * .035 * (1. + d * 4.);
    float path = exp(-abs(px) * mix(42., 5., smoothstep(0., .5, d)));
    float glit = pow(noise(w * vec2(2., 4.) + n * .5), 5.) * 9.;
    col += vec3(.86, .9, .96) * path * glit * .55;
    col += vec3(.1, .3, .8) * path * .07;
    col += vec3(.45, .5, .7) * uFlash * .22;
  }
  col += vec3(.08, .12, .22) * exp(-abs(uv.y) * 45.) * .5;
  return col;
}

// ---------- Estrellas y nebulosas ----------
vec3 space(vec2 uv){
  vec3 col = vec3(.006, .004, .014);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float depth = fract(fi / 3. + uTravel * .025);
    float sc = mix(3.2, .35, depth);
    float a = smoothstep(0., .35, depth) * smoothstep(1., .7, depth);
    vec2 p = uv * sc + vec2(fi * 7.3, fi * 3.1);
    vec2 q = vec2(fbm(p + uTime * .02), fbm(p + vec2(5.2, 1.3)));
    float n = fbm(p + 2.2 * q);
    vec3 nc = mix(vec3(.54, .36, 1.) * .7, vec3(.12, .4, .9) * .45, q.y);
    nc = mix(nc, vec3(1., .95, .92), pow(n, 5.) * .9);
    col += nc * pow(n, 2.3) * a * (.6 + uMid * .7);
    col *= 1. - smoothstep(.55, .82, fbm(p * 1.7 + 9.)) * .4 * a;
  }
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float depth = fract(fi / 4. + uTravel * .07);
    float sc = mix(30., 1.6, depth);
    float a = smoothstep(0., .5, depth) * smoothstep(1., .85, depth);
    col += starLayer(uv * sc + fi * 13.7, .08, .1, uTime) * a * (1. + uBass * 1.6) * vec3(.95, .93, 1.);
  }
  col += vec3(.9, .85, 1.) * uFlash * .22 * exp(-length(uv) * 1.5);
  return col;
}

// ---------- El desierto y sus oasis ----------
float palm(vec2 q, float lean, float H){
  if (q.y < -.01 || q.y > H * 1.5 || abs(q.x) > H) return 0.;
  float k = clamp(q.y / H, 0., 1.);
  float off = lean * k * k * H * .35;
  float trunk = step(abs(q.x - off), .0045 * (1.2 - k * .5)) * step(0., q.y) * step(q.y, H);
  vec2 top = vec2(lean * H * .35, H);
  float fr = 0.;
  for (int j = 0; j < 7; j++) {
    float a = 3.14159 * (float(j) / 6.) + sin(uTime * 1.5 + float(j)) * .05;
    vec2 dir = vec2(cos(a), sin(a) * .55);
    vec2 r = q - top;
    float along = dot(r, normalize(dir));
    float side = dot(r, vec2(-normalize(dir).y, normalize(dir).x));
    float L = H * .55;
    float droop = -along * along / L * .9;
    float wdt = .006 * sin(clamp(along / L, 0., 1.) * 3.14159);
    fr = max(fr, step(0., along) * step(along, L) * step(abs(side - droop * sign(dir.x + 1e-3)), wdt));
  }
  return max(trunk, fr);
}
vec3 desert(vec2 uv){
  float ar = uRes.x / uRes.y;
  vec3 col = mix(vec3(.98, .5, .22), vec3(.36, .07, .1), smoothstep(-.05, .2, uv.y));
  col = mix(col, vec3(.05, .025, .08), smoothstep(.15, .55, uv.y));
  col += starLayer(uv * 70., .03, .07, uTime) * smoothstep(.25, .5, uv.y) * .6;
  vec2 sp = vec2(-min(.36, ar * .26), .06);
  float sd = length(uv - sp), sr = .13 + uBass * .008;
  col += vec3(1., .45, .18) * exp(-(sd - sr) * 7.) * .35 * (1. + uFlare * 2.);
  col = mix(col, vec3(1., .84, .62) * (1. + uFlare * .3), smoothstep(sr, sr - .004, sd));
  col += vec3(.75, .7, .9) * uFlash * .35 * smoothstep(-.1, .4, uv.y);

  float shimmer = sin(uv.y * 110. + uTime * 7.) * .0022 * smoothstep(.08, -.12, uv.y);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float xs = 1.1 + fi * .55;
    float x = (uv.x + shimmer) * xs + uTravel * (.18 + fi * .32) + fi * 17.;
    float y = .02 - fi * .085 + ((noise(vec2(x * 1.3, fi * 10.)) - .5) + (noise(vec2(x * 2.9, fi * 3.)) - .5) * .35) * (.1 + fi * .05);
    vec3 dc = mix(vec3(.5, .2, .12), vec3(.025, .015, .02), fi / 3.);
    if (i == 2) {
      // Oasis ocasional: la duna se aplana, aparece el agua y las palmeras.
      float P = 16., lx = mod(x, P) - P * .5;
      float flat_ = smoothstep(1.6, .9, abs(lx));
      float fy = -.16;
      y = mix(y, fy, flat_);
      vec2 base = vec2(uv.x - lx / xs, fy);
      float pal = palm(uv - base - vec2(-.06, 0.), .8, .14) + palm(uv - base - vec2(.03, 0.), -.5, .11) + palm(uv - base - vec2(.1, 0.), .3, .16);
      if (pal > 0. && uv.y > fy) col = dc;
      float pool = flat_ * step(abs(lx), 1.1) * step(uv.y, fy) * step(fy - .055 * flat_, uv.y);
      if (pool > 0.) {
        float rip = sin(uv.y * 400. + uTime * 3.) * .5 + .5;
        col = mix(vec3(.9, .45, .22), vec3(.4, .1, .12), rip * .6) * (.6 + .4 * flat_);
        continue;
      }
    }
    float aa = 1.5 / uRes.y;
    col = mix(col, mix(dc * 1.6, dc, smoothstep(0., .05, y - uv.y)), smoothstep(y + aa, y - aa, uv.y));
  }
  float dust = fbm(vec2(uv.x * 3. + uTravel * 1.4, uv.y * 9. - uTime * .3));
  col += vec3(.5, .28, .16) * pow(dust, 3.) * .25 * (1. + uHigh);
  return col;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  vec3 col = uScene < .5 ? sea(uv) : (uScene < 1.5 ? space(uv) : desert(uv));
  col *= mix(.5, 1., smoothstep(1.25, .3, length(uv * vec2(.75, 1.))));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 100.) - .5) * .03;
  gl_FragColor = vec4(col * uFade, 1.);
}
`;

export const SCENES = [
  { name: 'El mar a medianoche', color: '#1F8FFF', speed: (bpm) => .5 * bpm / 80 },
  { name: 'Entre estrellas', color: '#8A5CFF', speed: (bpm) => 1.2 * bpm / 115 },
  { name: 'El desierto', color: '#F2F0EB', speed: (bpm) => 1.3 * bpm / 150 },
];

export const sceneForBpm = (bpm) => (bpm < 92 ? 0 : bpm <= 138 ? 1 : 2);

const rand = (a, b) => a + Math.random() * (b - a);

export function initStage(root) {
  const glCanvas = root.querySelector('.stage__gl');
  const fxCanvas = root.querySelector('.stage__fx');
  const fx = fxCanvas.getContext('2d');
  let quad = null;
  try { quad = createQuad(glCanvas, FRAG); } catch (e) { console.warn(e); }

  const s = {
    scene: 1, target: 1, fade: 1, speed: .4, travel: 0,
    bass: 0, mid: 0, high: 0, flash: 0, flare: 0,
    items: [], visible: true, w: 1, h: 1, dpr: 1,
  };

  new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; }).observe(root);

  function resize() {
    s.dpr = Math.min(window.devicePixelRatio || 1, 2);
    s.w = root.clientWidth; s.h = root.clientHeight;
    fxCanvas.width = s.w * s.dpr; fxCanvas.height = s.h * s.dpr;
  }
  resize();
  addEventListener('resize', resize);

  // Coordenadas del shader (uv) → píxeles CSS del escenario.
  const toPx = (x, y) => [s.w / 2 + x * s.h, s.h / 2 - y * s.h];
  const sunPx = () => toPx(-Math.min(.36, (s.w / s.h) * .26), .06);

  // ---------------- Eventos ----------------
  function bolt(x0, y0, x1, y1, rough) {
    let pts = [[x0, y0], [x1, y1]];
    let off = Math.hypot(x1 - x0, y1 - y0) * rough;
    for (let k = 0; k < 6; k++) {
      const next = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        next.push(pts[i], [(ax + bx) / 2 + rand(-off, off), (ay + by) / 2 + rand(-off, off) * .25]);
      }
      next.push(pts.at(-1));
      pts = next; off *= .55;
    }
    return pts;
  }
  function lightning() {
    const x = rand(.15, .85) * s.w, groundY = s.h * rand(.5, .58);
    const main = bolt(x, 0, x + rand(-.15, .15) * s.w, groundY, .22);
    const branches = [0, 1, 2].map(() => {
      const [bx, by] = main[Math.floor(rand(.15, .6) * main.length)];
      return bolt(bx, by, bx + rand(-.12, .12) * s.w, by + rand(.08, .2) * s.h, .25);
    });
    s.items.push({ type: 'bolt', t: 0, life: .55, paths: [main, ...branches] });
    s.flash = 1;
  }
  function supernova() {
    const x = rand(.2, .8) * s.w, y = rand(.2, .7) * s.h;
    const parts = Array.from({ length: 70 }, () => ({ a: rand(0, Math.PI * 2), v: rand(.2, 1) }));
    s.items.push({ type: 'nova', t: 0, life: 2, x, y, r: Math.min(s.w, s.h) * rand(.25, .45), parts });
    s.flash = .7;
  }
  function meteors() {
    for (let i = 0; i < Math.round(rand(6, 14)); i++) {
      s.items.push({
        type: 'meteor', t: -rand(0, .8), life: rand(.6, 1.1),
        x: rand(.3, 1.2) * s.w, y: rand(-.1, .25) * s.h,
        a: Math.PI * rand(.68, .78), len: rand(.15, .35) * s.w, dist: rand(.35, .7) * s.w,
      });
    }
  }
  function starRain() {
    for (let i = 0; i < 60; i++) {
      s.items.push({ type: 'streak', t: -rand(0, .3), life: rand(.5, .9), a: rand(0, Math.PI * 2), r0: rand(.02, .25) * s.h, len: rand(.05, .2) * s.h });
    }
  }
  function solarFlare() {
    const [cx, cy] = sunPx(), R = .13 * s.h;
    const arcs = Array.from({ length: Math.round(rand(3, 6)) }, () => {
      const a0 = rand(-Math.PI * .95, -Math.PI * .05);
      const span = rand(.25, .7) * (Math.random() < .5 ? -1 : 1);
      return { a0, a1: a0 + span, h: rand(1.5, 2.8) };
    });
    const parts = Array.from({ length: 40 }, () => ({ a: rand(-Math.PI, 0), v: rand(.4, 1) }));
    s.items.push({ type: 'flare', t: 0, life: 1.8, cx, cy, R, arcs, parts });
    s.flare = 1;
  }

  // Se usa la escena destino para no mezclar eventos durante el fundido.
  function low() { (s.target === 1 ? supernova : lightning)(); }
  function high() { [meteors, starRain, solarFlare][s.target](); }

  function drawFx(dt) {
    fx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    fx.clearRect(0, 0, s.w, s.h);
    fx.globalCompositeOperation = 'lighter';
    fx.lineCap = 'round';
    s.items = s.items.filter((it) => (it.t += dt) < it.life);
    for (const it of s.items) {
      if (it.t < 0) continue;
      const k = it.t / it.life;
      if (it.type === 'bolt') {
        const a = (1 - k) * (Math.random() < .25 ? .3 : 1);
        it.paths.forEach((pts, j) => {
          fx.shadowBlur = 24; fx.shadowColor = 'rgba(160,190,255,.9)';
          fx.strokeStyle = `rgba(235,240,255,${a * (j ? .55 : 1)})`;
          fx.lineWidth = j ? 1 : 2.2;
          fx.beginPath(); pts.forEach(([x, y], i) => (i ? fx.lineTo(x, y) : fx.moveTo(x, y))); fx.stroke();
        });
        fx.shadowBlur = 0;
      } else if (it.type === 'nova') {
        const e = 1 - Math.pow(1 - k, 3);
        const g = fx.createRadialGradient(it.x, it.y, 0, it.x, it.y, it.r * (.15 + e * .5));
        g.addColorStop(0, `rgba(255,250,245,${(1 - k) * .95})`);
        g.addColorStop(.3, `rgba(170,130,255,${(1 - k) * .5})`);
        g.addColorStop(1, 'rgba(138,92,255,0)');
        fx.fillStyle = g; fx.beginPath(); fx.arc(it.x, it.y, it.r, 0, Math.PI * 2); fx.fill();
        fx.strokeStyle = `rgba(200,180,255,${(1 - k) * .6})`; fx.lineWidth = 1.5 * (1 - k) + .3;
        fx.beginPath(); fx.arc(it.x, it.y, it.r * e, 0, Math.PI * 2); fx.stroke();
        fx.fillStyle = `rgba(255,245,240,${(1 - k) * .9})`;
        for (const p of it.parts) {
          const d = it.r * e * p.v * 1.1;
          fx.fillRect(it.x + Math.cos(p.a) * d, it.y + Math.sin(p.a) * d, 1.6, 1.6);
        }
      } else if (it.type === 'meteor') {
        const d = it.dist * k, hx = it.x + Math.cos(it.a) * d, hy = it.y + Math.sin(it.a) * d;
        const tx = hx - Math.cos(it.a) * it.len, ty = hy - Math.sin(it.a) * it.len;
        const g = fx.createLinearGradient(hx, hy, tx, ty);
        const a = Math.sin(k * Math.PI);
        g.addColorStop(0, `rgba(240,245,255,${a})`); g.addColorStop(1, 'rgba(120,170,255,0)');
        fx.strokeStyle = g; fx.lineWidth = 1.6;
        fx.beginPath(); fx.moveTo(hx, hy); fx.lineTo(tx, ty); fx.stroke();
      } else if (it.type === 'streak') {
        const cx = s.w / 2, cy = s.h / 2, r = it.r0 + k * k * s.h * 1.1, l = it.len * (1 + k * 3);
        const a = Math.sin(k * Math.PI) * .9;
        fx.strokeStyle = `rgba(235,230,255,${a})`; fx.lineWidth = .6 + k * 1.6;
        fx.beginPath();
        fx.moveTo(cx + Math.cos(it.a) * r, cy + Math.sin(it.a) * r);
        fx.lineTo(cx + Math.cos(it.a) * (r + l), cy + Math.sin(it.a) * (r + l));
        fx.stroke();
      } else if (it.type === 'flare') {
        const grow = Math.min(1, k * 2.2), a = 1 - Math.max(0, (k - .45) / .55);
        fx.shadowBlur = 18; fx.shadowColor = 'rgba(255,120,40,.9)';
        for (const arc of it.arcs) {
          const p0 = [it.cx + Math.cos(arc.a0) * it.R, it.cy + Math.sin(arc.a0) * it.R];
          const p1 = [it.cx + Math.cos(arc.a1) * it.R, it.cy + Math.sin(arc.a1) * it.R];
          const am = (arc.a0 + arc.a1) / 2;
          const c = [it.cx + Math.cos(am) * it.R * arc.h, it.cy + Math.sin(am) * it.R * arc.h];
          fx.strokeStyle = `rgba(255,170,90,${a * .9})`; fx.lineWidth = 2.4;
          fx.beginPath(); fx.moveTo(...p0);
          for (let i = 1; i <= 24 * grow; i++) {
            const t = i / 24, u = 1 - t;
            fx.lineTo(u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]);
          }
          fx.stroke();
        }
        fx.shadowBlur = 0;
        fx.fillStyle = `rgba(255,200,140,${a})`;
        for (const p of it.parts) {
          const d = it.R * (1 + k * 2.5 * p.v);
          fx.fillRect(it.cx + Math.cos(p.a) * d, it.cy + Math.sin(p.a) * d, 2, 2);
        }
      }
    }
  }

  let lastT = performance.now();
  function tick(now) {
    const dt = Math.min(.05, (now - lastT) / 1000);
    lastT = now;
    if (s.visible) {
      // Fundido a negro al cambiar de escena.
      if (s.target !== s.scene) { s.fade -= dt * 1.6; if (s.fade <= 0) { s.fade = 0; s.scene = s.target; } }
      else s.fade = Math.min(1, s.fade + dt * .8);

      s.travel += dt * s.speed * (1 + s.bass * .4);
      s.flash *= Math.pow(.02, dt);
      s.flare *= Math.pow(.15, dt);

      if (quad) {
        const scale = Math.min(window.devicePixelRatio || 1, 2) * (innerWidth < 760 ? .5 : .65);
        const [w, h] = quad.resize(scale);
        quad.set('uRes', w, h);
        quad.set('uTime', now / 1000 % 1000);
        quad.set('uTravel', s.travel);
        quad.set('uScene', s.scene);
        quad.set('uFade', s.fade);
        quad.set('uBass', s.bass);
        quad.set('uMid', s.mid);
        quad.set('uHigh', s.high);
        quad.set('uFlash', s.flash);
        quad.set('uFlare', s.flare);
        quad.draw();
      }
      drawFx(dt);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return {
    setScene(i, bpm) {
      s.target = i;
      s.speed = SCENES[i].speed(bpm);
      if (i !== s.scene) s.items = [];
    },
    setLevels(bass, mid, high) { s.bass = bass; s.mid = mid; s.high = high; },
    low, high,
    resetTravel() { s.travel = 0; },
  };
}
