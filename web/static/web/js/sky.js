// Cielo de fondo: un día completo atado al scroll (alba → día → ocaso → noche → alba)
// con un sol oscuro al estilo de un agujero negro, y refracción del agua del cursor.
import { createQuad } from './gl.js';

const FRAG = `
uniform vec2 uRes;
uniform float uTime, uHorizon, uStars, uSunLight;
uniform vec3 uTop, uMid, uHor, uSun; // uSun = x, y, radio (unidades: alto de pantalla)
uniform vec4 uRip[12];               // x, y, inicio, fuerza

vec3 skyColor(vec2 uv){
  float t = clamp((uv.y - uHorizon) / (1. - uHorizon), 0., 1.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .38, t));
  return mix(c, uTop, smoothstep(.3, 1., t));
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes.y;

  // Ondas del cursor: desplazan el cielo como si fuera agua.
  vec2 disp = vec2(0.);
  float shine = 0.;
  for (int i = 0; i < 12; i++){
    vec4 r = uRip[i];
    float age = uTime - r.z;
    if (r.w <= 0. || age < 0. || age > 2.4) continue;
    vec2 d = uv - r.xy;
    float dist = length(d), front = age * .32;
    float w = sin((dist - front) * 70.) * exp(-abs(dist - front) * 22.) * exp(-age * 1.7) * r.w;
    disp += d / (dist + 1e-4) * w * .01;
    shine += max(w, 0.);
  }
  uv += disp;

  // Lente gravitacional: el fondo se curva alrededor del sol oscuro.
  vec2 p = (uv - uSun.xy) / uSun.z;
  float r = length(p);
  vec2 lensUv = uv - p / max(r, .001) * uSun.z * (1.2 / max(r * r, 1.));

  vec3 col = skyColor(lensUv);
  float above = smoothstep(uHorizon - .02, uHorizon + .12, lensUv.y);
  col += starLayer(lensUv * 140., .05, .07, uTime) * uStars * above * .9;
  col += starLayer(lensUv * 70. + 9., .025, .08, uTime * .7) * uStars * above;

  // Bruma y nubes bajas, cinematográficas.
  float haze = fbm(vec2(lensUv.x * 1.6 + uTime * .008, lensUv.y * 7.));
  col = mix(col, col * 1.25 + uHor * .08, haze * smoothstep(.75, uHorizon, lensUv.y) * .45);
  col += uHor * exp(-max(uv.y - uHorizon, 0.) * 9.) * .25;

  // --- Sol oscuro ---
  float L = uSunLight;
  // Anillo de fotones y halo del disco trasero curvado por la gravedad.
  float ring = exp(-pow((r - 1.03) / .025, 2.)) * 1.6;
  float halo = exp(-pow((r - 1.22) / .2, 2.)) * (.55 + .45 * abs(p.y) / max(r, .001));
  float ang = atan(p.y, p.x);
  float swirl = fbm(vec2(ang * 3. + uTime * .25, r * 4. - uTime * .4));
  halo *= .6 + .8 * swirl;
  float doppler = 1. + .55 * (-p.x / (abs(p.x) + 1.));
  vec3 diskCol = vec3(1., .62, .32);
  vec3 hot = vec3(1., .94, .86);

  col *= smoothstep(.98, 1.03, r);               // sombra: el sol no emite
  col += mix(diskCol, hot, .5) * (ring + halo * doppler) * L;

  // Disco de acreción delantero, casi de canto, cruzando frente a la sombra.
  float w = .045 + .035 * abs(p.x);
  float y = p.y + .06 * p.x * p.x * .1;
  float band = exp(-pow(y / w, 2.)) * smoothstep(4.6, 1.2, abs(p.x));
  float turb = fbm(vec2(p.x * 2.6 - uTime * .35 * sign(p.x), y * 18.));
  float disk = band * (.45 + 1.1 * turb) * doppler;
  col = mix(col, col * .2, band * .55 * step(r, 1.03)); // el disco tapa la sombra
  col += mix(diskCol, hot, clamp(disk - .4, 0., 1.)) * disk * 1.3 * L;
  col += diskCol * exp(-max(r - 1., 0.) * 1.6) * .12 * L; // resplandor

  col += vec3(1., .96, .9) * pow(shine, 3.) * .5;
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .025;
  gl_FragColor = vec4(col, 1.);
}
`;

// Fotogramas del día. p: fase 0..1; sunY: altura del centro sobre el horizonte.
const KEYS = [
  { p: 0.00, top: [8, 10, 26],  mid: [52, 38, 74],   hor: [204, 116, 78],  stars: .45, sunY: .1,   sunX: .5,  light: 1 },
  { p: 0.20, top: [30, 56, 80], mid: [104, 120, 130], hor: [196, 186, 166], stars: 0,   sunY: .5,   sunX: .56, light: 1 },
  { p: 0.42, top: [18, 12, 34], mid: [104, 28, 48],  hor: [238, 92, 38],   stars: .2,  sunY: .04,  sunX: .64, light: 1 },
  { p: 0.52, top: [5, 5, 12],   mid: [14, 12, 28],   hor: [40, 24, 44],    stars: .85, sunY: -.25, sunX: .7,  light: .6 },
  { p: 0.70, top: [2, 2, 6],    mid: [5, 6, 14],     hor: [10, 14, 28],    stars: 1,   sunY: -.5,  sunX: .5,  light: .3 },
  { p: 0.88, top: [6, 8, 20],   mid: [24, 20, 46],   hor: [96, 58, 74],    stars: .65, sunY: -.18, sunX: .4,  light: .7 },
  { p: 1.00, top: [8, 10, 26],  mid: [52, 38, 74],   hor: [204, 116, 78],  stars: .45, sunY: .1,   sunX: .5,  light: 1 },
];

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

function frameAt(phase) {
  let i = 0;
  while (i < KEYS.length - 2 && phase > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(Math.min(1, Math.max(0, (phase - a.p) / (b.p - a.p))));
  const mix = (k) => Array.isArray(a[k]) ? a[k].map((v, j) => lerp(v, b[k][j], t) / 255) : lerp(a[k], b[k], t);
  return { top: mix('top'), mid: mix('mid'), hor: mix('hor'), stars: mix('stars'), sunY: mix('sunY'), sunX: mix('sunX'), light: mix('light') };
}

// Fase del día según qué marca [data-phase] ocupa el centro de la pantalla.
function scrollPhase(sections) {
  const center = window.scrollY + innerHeight / 2;
  const marks = sections.map((s) => { const r = s.getBoundingClientRect(); return { y: r.top + window.scrollY + r.height / 2, p: +s.dataset.phase }; });
  marks[0].y = Math.min(marks[0].y, innerHeight / 2);
  marks[marks.length - 1].y = Math.max(marks.at(-1).y, document.documentElement.scrollHeight - innerHeight / 2);
  if (center <= marks[0].y) return marks[0].p;
  for (let i = 0; i < marks.length - 1; i++) {
    if (center <= marks[i + 1].y) return lerp(marks[i].p, marks[i + 1].p, (center - marks[i].y) / (marks[i + 1].y - marks[i].y));
  }
  return marks.at(-1).p;
}

export function initSky(canvas, ripples, reducedMotion) {
  const sections = [...document.querySelectorAll('[data-phase]')];
  const land = document.querySelector('.land');
  let quad;
  try { quad = createQuad(canvas, FRAG); } catch (e) { console.warn(e); }
  if (!quad) { canvas.style.background = 'linear-gradient(#0a0c1c, #3a2a4a 70%, #b8704a)'; return; }

  const start = performance.now();
  const ripBuf = new Float32Array(48);
  let phase = 0, smoothPhase = 0;

  function tick(now) {
    const t = (now - start) / 1000;
    const scale = Math.min(window.devicePixelRatio || 1, 2) * (innerWidth < 760 ? .45 : .6);
    const [w, h] = quad.resize(scale);

    phase = scrollPhase(sections);
    smoothPhase += (phase - smoothPhase) * (reducedMotion ? 1 : .08);
    const f = frameAt(smoothPhase);

    // Salida inicial: el sol oscuro emerge del horizonte.
    const intro = reducedMotion ? 1 : smooth(Math.min(1, t / 3.2));
    const horizon = (land.offsetHeight * .72) / innerHeight;
    const radius = Math.min(.13, .085 * (w / h) + .04);
    const aspect = w / h;

    quad.set('uRes', w, h);
    quad.set('uTime', t);
    quad.set('uHorizon', horizon);
    quad.set('uStars', f.stars);
    quad.set('uSunLight', f.light * (.25 + .75 * intro));
    quad.set('uTop', ...f.top);
    quad.set('uMid', ...f.mid);
    quad.set('uHor', ...f.hor);
    quad.set('uSun', f.sunX * aspect, horizon + f.sunY - (1 - intro) * .3, radius);

    ripBuf.fill(0);
    ripples.list.slice(-12).forEach((r, i) => ripBuf.set([r.x / innerWidth * aspect, 1 - r.y / innerHeight, (r.t - start) / 1000, r.s], i * 4));
    quad.set('uRip', ripBuf);
    quad.draw();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
