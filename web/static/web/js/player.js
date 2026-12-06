// Reproductor: carga cada canción desde el proxy de Drive, detecta su tempo
// y alimenta al escenario con graves/medios/agudos en tiempo real.
import { SCENES, sceneForBpm } from './stage.js';

const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

// Tempo por autocorrelación de la envolvente de ataques (45 s desde el 20 % de la canción).
function detectBpm(buffer) {
  const sr = buffer.sampleRate, hop = 512;
  const a = buffer.getChannelData(0);
  const b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a;
  const start = Math.floor(buffer.length * .2);
  const n = Math.floor(Math.min(buffer.length - start, sr * 45) / hop);
  const onset = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    let e = 0;
    for (let j = 0, o = start + i * hop; j < hop; j++) { const v = (a[o + j] + b[o + j]) * .5; e += v * v; }
    e = Math.log1p(e * 50);
    onset[i] = Math.max(0, e - prev);
    prev = e;
  }
  const fps = sr / hop;
  let best = 0, bestBpm = 120;
  for (let bpm = 60; bpm <= 200; bpm += .5) {
    const lag = fps * 60 / bpm, l0 = Math.floor(lag), f = lag - l0;
    let sum = 0;
    for (let i = 0; i + l0 + 1 < n; i++) sum += onset[i] * (onset[i + l0] * (1 - f) + onset[i + l0 + 1] * f);
    sum *= Math.exp(-.5 * Math.pow(Math.log2(bpm / 120) / .9, 2)); // preferencia perceptual ~120
    if (sum > best) { best = sum; bestBpm = bpm; }
  }
  return Math.round(bestBpm);
}

async function fetchBlob(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text() || `HTTP ${res.status}`);
  const total = +res.headers.get('Content-Length') || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onProgress(total ? got / total : null);
  }
  return new Blob(chunks, { type: res.headers.get('Content-Type') || 'audio/mpeg' });
}

const storage = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } },
};

export function initPlayer(section, stage) {
  const songs = JSON.parse(document.getElementById('songs-data').textContent);
  if (!songs.length) return;

  const audio = document.getElementById('audio');
  const $ = (name) => section.querySelector(`[data-hud="${name}"]`);
  const hud = { index: $('index'), title: $('title'), scene: $('scene'), time: $('time'), duration: $('duration'), seek: $('seek'), volume: $('volume'), loading: $('loading') };
  const tracks = [...section.querySelectorAll('.track')];

  let ctx, analyser, freq, current = -1, token = 0, objectUrl = null;
  const ema = { low: .3, high: .1 };
  const last = { low: 0, high: 0 };

  function ensureAudioGraph() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = .55;
    ctx.createMediaElementSource(audio).connect(analyser);
    analyser.connect(ctx.destination);
    freq = new Uint8Array(analyser.frequencyBinCount);
  }

  const band = (lo, hi) => {
    const hz = ctx.sampleRate / analyser.fftSize;
    const a = Math.max(1, Math.floor(lo / hz)), b = Math.min(freq.length - 1, Math.ceil(hi / hz));
    let s = 0;
    for (let i = a; i <= b; i++) s += freq[i];
    return s / ((b - a + 1) * 255);
  };

  function analyse() {
    requestAnimationFrame(analyse);
    if (!ctx || audio.paused) { stage.setLevels(0, 0, 0); return; }
    analyser.getByteFrequencyData(freq);
    const low = band(20, 90), mid = band(250, 2000), high = band(6000, 14000);
    stage.setLevels(low, mid, high);

    // Picos respecto a la media reciente: graves muy bajos y agudos muy altos.
    const now = performance.now();
    if (low > ema.low * 1.35 + .04 && low > .5 && now - last.low > 2200) { stage.low(); last.low = now; }
    if (high > ema.high * 1.5 + .03 && high > .12 && now - last.high > 3000) { stage.high(); last.high = now; }
    ema.low += (low - ema.low) * .02;
    ema.high += (high - ema.high) * .02;
  }
  requestAnimationFrame(analyse);

  function setLoading(p) {
    if (p === false) { hud.loading.hidden = true; return; }
    hud.loading.hidden = false;
    hud.loading.classList.toggle('is-indeterminate', p === null);
    hud.loading.style.setProperty('--p', `${Math.round((p ?? .3) * 100)}%`);
  }

  function applyScene(bpm) {
    const i = sceneForBpm(bpm);
    stage.setScene(i, bpm);
    hud.scene.textContent = `${SCENES[i].name} · ${bpm} BPM`;
    hud.scene.style.setProperty('--scene', SCENES[i].color);
  }

  async function load(i, autoplay = true) {
    const song = songs[(i + songs.length) % songs.length];
    current = songs.indexOf(song);
    const my = ++token;
    tracks.forEach((t, j) => t.classList.toggle('is-active', j === current));
    hud.index.textContent = `${String(song.n).padStart(2, '0')} / ${String(songs.length).padStart(2, '0')}`;
    hud.title.textContent = song.title;
    hud.scene.textContent = 'Sintonizando…';
    audio.pause();
    setLoading(null);
    ensureAudioGraph();

    try {
      const blob = await fetchBlob(`/audio/${song.id}/`, (p) => my === token && setLoading(p));
      if (my !== token) return;
      let bpm = song.bpm || +storage.get(`rubiq:bpm:${song.id}`);
      if (!bpm) {
        hud.scene.textContent = 'Midiendo el pulso…';
        const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
        if (my !== token) return;
        bpm = detectBpm(decoded);
        storage.set(`rubiq:bpm:${song.id}`, bpm);
      }
      applyScene(bpm);
      const meta = section.querySelector(`[data-bpm-for="${song.id}"]`);
      if (meta) meta.textContent = [song.style, `${bpm} BPM`].filter(Boolean).join(' · ');

      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      audio.src = objectUrl;
      stage.resetTravel();
      setLoading(false);
      if (autoplay) await play();
    } catch (e) {
      if (my !== token) return;
      console.error(e);
      setLoading(false);
      hud.scene.textContent = 'Esta cara no respondió. Intenta de nuevo.';
    }
  }

  async function play() {
    ensureAudioGraph();
    if (ctx.state === 'suspended') await ctx.resume();
    if (current < 0) return load(0);
    try { await audio.play(); } catch (e) { console.warn(e); }
  }

  function toggle() {
    if (current < 0 || !audio.src) return load(Math.max(current, 0));
    audio.paused ? play() : audio.pause();
  }

  section.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action], .track');
    if (!btn) return;
    if (btn.classList.contains('track')) return +btn.dataset.index === current && audio.src ? toggle() : load(+btn.dataset.index);
    ({ toggle, prev: () => load(current - 1), next: () => load(current + 1) })[btn.dataset.action]();
  });

  audio.addEventListener('play', () => section.classList.add('is-playing'));
  audio.addEventListener('pause', () => section.classList.remove('is-playing'));
  audio.addEventListener('ended', () => load(current + 1));
  audio.addEventListener('loadedmetadata', () => { hud.duration.textContent = fmt(audio.duration); });
  audio.addEventListener('timeupdate', () => {
    hud.time.textContent = fmt(audio.currentTime);
    if (audio.duration && !hud.seek.matches(':active')) hud.seek.value = (audio.currentTime / audio.duration) * 1000;
  });
  hud.seek.addEventListener('input', () => { if (audio.duration) audio.currentTime = (hud.seek.value / 1000) * audio.duration; });
  hud.volume.addEventListener('input', () => { audio.volume = +hud.volume.value; });
  audio.volume = +hud.volume.value;
}
