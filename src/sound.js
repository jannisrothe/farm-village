// Sounds are made here while the game runs, the music is one recorded track for each season. Nothing plays before the first tap.
import { riverAt, ROAD_Y } from './map.js';

const KEY = 'farm-village-sound';
export const on = { sound: true, music: true };
try { Object.assign(on, JSON.parse(localStorage.getItem(KEY))); } catch { /* the usual settings */ }
let ctx = null, out = null, band = null, noise = null, river = null, wind = null;

export function wake() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
  const Audio = window.AudioContext ?? window.webkitAudioContext;
  if (!Audio) return;
  ctx = new Audio();
  const limit = ctx.createDynamicsCompressor(); limit.connect(ctx.destination);
  out = ctx.createGain(); band = ctx.createGain();
  out.gain.value = on.sound ? 0.5 : 0; band.gain.value = on.music ? 0.5 : 0;
  out.connect(limit); band.connect(limit);
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  river = bed('lowpass', 620); wind = bed('bandpass', 380);
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
export function toggle(what) {
  on[what] = !on[what];
  try { localStorage.setItem(KEY, JSON.stringify(on)); } catch { /* kept until the page closes */ }
  if (!ctx) return;
  out.gain.setTargetAtTime(on.sound ? 0.5 : 0, ctx.currentTime, 0.05);
  band.gain.setTargetAtTime(on.music ? 0.5 : 0, ctx.currentTime, 0.3);
  if (!on.music) hush(1.5);
}
/** An endless soft rush, silent at first. */
function bed(type, tone) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
  src.buffer = noise; src.loop = true; f.type = type; f.frequency.value = tone; v.gain.value = 0;
  src.connect(f).connect(v).connect(out); src.start();
  return { v, f };
}
/** One tone that fades away. */
function tone(freq, at, long, loud, { type = 'sine', to = freq, into = out } = {}) {
  const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + long);
  v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(loud, t + 0.008); v.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(v).connect(into); o.start(t); o.stop(t + long + 0.02);
}
/** A short burst of noise: chips, leaves, drops. */
function burst(at, long, loud, freq, type = 'bandpass', q = 1) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), t = ctx.currentTime + at;
  src.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  v.gain.setValueAtTime(loud, t); v.gain.exponentialRampToValueAtTime(0.0001, t + long);
  src.connect(f).connect(v).connect(out); src.start(t, Math.random() * 2, long + 0.05);
}
const any = (a, b) => a + Math.random() * (b - a);
const SOUNDS = {
  click: () => { tone(620, 0, 0.05, 0.1, { type: 'triangle', to: 480 }); },
  no: () => { tone(220, 0, 0.14, 0.12, { type: 'triangle', to: 170 }); },
  pop: () => { tone(420, 0, 0.09, 0.12, { to: 620 }); },
  coin: () => { tone(1320, 0, 0.12, 0.09, { type: 'triangle' }); tone(1760, 0.07, 0.25, 0.09, { type: 'triangle' }); },
  wood: () => { burst(0, 0.09, 0.4, 420); tone(150, 0, 0.12, 0.25, { to: 90 }); },
  hire: () => { [523, 659, 784].forEach((f, i) => tone(f, i * 0.08, 0.22, 0.12, { type: 'triangle' })); },
  give: () => { for (let i = 0; i < 3; i++) { burst(i * 0.11, 0.07, 0.25, 300); tone(130, i * 0.11, 0.1, 0.2, { to: 90 }); } },
  done: () => { [659, 880].forEach((f, i) => tone(f, i * 0.12, 0.4, 0.12, { type: 'triangle' })); },
  feast: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.5, 0.14, { type: 'triangle' })); },
  chop: (n) => { burst(0, 0.06, 0.35 * n, any(700, 950)); tone(any(150, 180), 0, 0.1, 0.25 * n, { to: 90 }); },
  build: (n) => { for (const t of [0, 0.22]) { burst(t, 0.03, 0.2 * n, 2400); tone(any(480, 560), t, 0.06, 0.14 * n, { type: 'triangle', to: 380 }); } },
  sow: (n) => { burst(0, 0.12, 0.16 * n, any(420, 600), 'lowpass'); },
  harvest: (n) => { burst(0, 0.1, 0.14 * n, any(2600, 3600)); burst(0.09, 0.08, 0.1 * n, 3200); },
  water: (n) => { for (let i = 0; i < 5; i++) tone(any(900, 1700), i * 0.05, 0.05, 0.05 * n, { to: any(500, 800) }); burst(0, 0.3, 0.07 * n, 3400, 'highpass'); },
  bird: (n) => { const f = any(2100, 3300), m = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < m; i++) tone(f * any(0.92, 1.1), i * any(0.1, 0.16), 0.08, 0.045 * n, { to: f * any(1.05, 1.35) }); },
  cricket: (n) => { for (let i = 0; i < 5; i++) tone(4300, i * 0.045, 0.03, 0.02 * n); },
};
let lastAt = {};
export function play(name, loud = 1) {
  if (!ctx || !on.sound || ctx.state !== 'running') return;
  // The same sound never piles up.
  if (ctx.currentTime - (lastAt[name] ?? -1) < 0.06) return;
  lastAt[name] = ctx.currentTime;
  SOUNDS[name](loud);
}

let nextWork = 0, nextBird = 2;
/** What can be heard where the camera is: people at work, birds, the river, winter wind. */
export function around(s, camera, speed, season, dt) {
  if (!ctx || ctx.state !== 'running') return;
  if (on.music) music(season);
  const near = 1 / (1 + Math.abs(camera.x - riverAt(camera.y || ROAD_Y)) / 7), close = Math.min(1, camera.tile / 64);
  river.v.gain.setTargetAtTime(0.11 * near * close, ctx.currentTime, 0.5);
  wind.v.gain.setTargetAtTime(season === 'winter' ? 0.07 + 0.04 * Math.sin(ctx.currentTime * 0.4) : 0.012, ctx.currentTime, 0.8);
  if (!speed || !on.sound) return;
  if ((nextWork -= dt) <= 0) {
    nextWork = any(0.35, 0.7);
    const wide = innerWidth / camera.tile / 2, high = innerHeight / camera.tile / 2, names = { chop: 'chop', fell: 'chop', build: 'build', sow: 'sow', harvest: 'harvest', water: 'water' };
    const list = s.people.filter((p) => names[p.task?.type] && !p.way.length && Math.abs(p.x - camera.x) < wide && Math.abs(p.y - camera.y) < high);
    if (list.length) { const p = list[Math.floor(Math.random() * list.length)]; play(p.task.fells ? 'chop' : names[p.task.type], 0.8 * close * (1 - 0.6 * Math.hypot(p.x - camera.x, p.y - camera.y) / Math.hypot(wide, high))); }
  }
  if ((nextBird -= dt) <= 0) {
    nextBird = { spring: any(1.5, 5), summer: any(3, 8), autumn: any(6, 14), winter: any(15, 35) }[season] ?? 8;
    play(s.evening && season !== 'winter' ? 'cricket' : 'bird', any(0.5, 1));
  }
}
// One recorded track for each season. loud brings them all to the same level, end is where the last note fades.
const TRACKS = { spring: { loud: 0.83, end: 90 }, summer: { loud: 0.57, end: 89.4 }, autumn: { loud: 0.7, end: 90 }, winter: { loud: 0.99, end: 90 } }, FADE = 4;
let tune = null, loading = false, retry = 0;
function hush(long) {
  if (!tune) return;
  const { src, v } = tune, now = ctx.currentTime;
  v.gain.cancelScheduledValues(now); v.gain.setValueAtTime(v.gain.value, now); v.gain.linearRampToValueAtTime(0, now + long);
  src.stop(now + long); tune = null;
}
/** Plays the season's track. Near its end, or when the season changes, the next one fades in over it. */
async function music(season) {
  const t = TRACKS[season], now = ctx.currentTime;
  if (loading || now < retry || (tune?.season === season && now < tune.until)) return;
  loading = true;
  try {
    // Only the track that plays is kept.
    const buffer = tune?.season === season ? tune.src.buffer : await ctx.decodeAudioData(await fetch(`assets/music/${season}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
    if (!on.music) return;
    const src = ctx.createBufferSource(), v = ctx.createGain(), at = ctx.currentTime;
    hush(FADE);
    src.buffer = buffer; src.connect(v).connect(band);
    v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(t.loud, at + FADE / 2);
    src.start(at); tune = { src, v, season, until: at + t.end - FADE };
  } catch { retry = now + 30; /* silence until then */ } finally { loading = false; }
}
