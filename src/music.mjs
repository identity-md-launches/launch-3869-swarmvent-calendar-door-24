// Original instrumental score for door 24, synthesized from scratch (no samples, no voices).
// 80 BPM, D minor turning to D major after the stomp. Usage: node src/music.mjs out.wav
import fs from 'node:fs';
import { DUR, BAR, BEAT, STOMP, STAR, RABBIT_GLOW, clopTimes } from './timeline.mjs';

const SR = 44100, N = Math.ceil(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N), SL = new Float32Array(N), SR_ = new Float32Array(N);
const TAU = Math.PI * 2;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 1234567;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const bt = (bar, beat) => (bar - 1) * BAR + beat * BEAT; // bar is 1-based

function out(i, v, gl, gr, send) { L[i] += v * gl; R[i] += v * gr; SL[i] += v * gl * send; SR_[i] += v * gr * send; }
const panG = (p) => [Math.cos((p + 1) * Math.PI / 4), Math.sin((p + 1) * Math.PI / 4)];

// ---------- instruments
function bell(m, t0, vel, pan = 0, dec = 1, send = 0.45) {
  const f = mtof(m), [gl, gr] = panG(pan);
  const parts = [[1, 1, 1.6], [2, 0.28, 0.8], [2.76, 0.3, 0.45], [5.4, 0.1, 0.22], [8.93, 0.04, 0.12]].filter((p) => p[0] * f < 16000);
  const len = Math.floor(SR * Math.min(5 * dec, 6)), i0 = Math.floor(t0 * SR);
  for (let n = 0; n < len && i0 + n < N; n++) {
    const tt = n / SR; let v = 0;
    for (const [r, a, d] of parts) v += a * Math.exp(-tt / (d * dec)) * Math.sin(TAU * f * r * tt);
    v *= vel * Math.min(1, tt / 0.0015);
    if (i0 + n >= 0) out(i0 + n, v, gl, gr, send);
  }
}
const tables = new Map();
function sawTable(nh) {
  if (tables.has(nh)) return tables.get(nh);
  const T = new Float32Array(4096);
  for (let n = 1; n <= nh; n++) { const a = 1 / Math.pow(n, 1.25) * (n > 8 ? Math.exp(-(n - 8) * 0.25) : 1); for (let i = 0; i < 4096; i++) T[i] += a * Math.sin(TAU * n * i / 4096); }
  let mx = 0; for (const v of T) mx = Math.max(mx, Math.abs(v)); for (let i = 0; i < 4096; i++) T[i] /= mx;
  tables.set(nh, T); return T;
}
function strings(m, t0, dur, vel, pan = 0, o = {}) {
  const f = mtof(m), [gl, gr] = panG(pan), att = o.att ?? 0.22, rel = o.rel ?? 0.45, trem = o.trem || 0, voices = o.voices || 3;
  const T = sawTable(Math.max(1, Math.min(16, Math.floor(6500 / f)))), i0 = Math.floor(t0 * SR), len = Math.floor((dur + rel) * SR);
  const det = voices === 3 ? [-6, 0, 6] : [-4, 4];
  const ph = det.map(() => rnd()), inc = det.map((c) => f * Math.pow(2, c / 1200) / SR);
  let lp = 0; const vr = 5.2 + rnd() * 0.4, vd = 0.0035;
  for (let n = 0; n < len && i0 + n < N; n++) {
    const tt = n / SR;
    let env = Math.min(1, tt / att); env = env * env * (3 - 2 * env);
    if (tt > dur) env *= Math.max(0, 1 - (tt - dur) / rel);
    const vib = 1 + vd * Math.min(1, tt / 0.5) * Math.sin(TAU * vr * tt);
    let v = 0;
    for (let k = 0; k < ph.length; k++) { ph[k] += inc[k] * vib; ph[k] -= Math.floor(ph[k]); const p = ph[k] * 4096, j = p | 0, fr = p - j; v += T[j] + (T[(j + 1) & 4095] - T[j]) * fr; }
    v /= ph.length; lp += (v - lp) * 0.35;
    let a = env * vel; if (trem) a *= 1 - trem * 0.5 * (1 + Math.sin(TAU * 11 * tt));
    if (i0 + n >= 0) out(i0 + n, lp * a, gl, gr, 0.55);
  }
}
function pizz(m, t0, vel, pan = 0, dur = 0.9) {
  const f = mtof(m), [gl, gr] = panG(pan), P = Math.max(2, Math.round(SR / f)), buf = new Float32Array(P);
  let prev = 0; for (let i = 0; i < P; i++) { const x = rnd() * 2 - 1; prev = prev * 0.6 + x * 0.4; buf[i] = prev; }
  const i0 = Math.floor(t0 * SR), len = Math.floor(dur * SR); let idx = 0;
  for (let n = 0; n < len && i0 + n < N; n++) {
    const a = buf[idx], b = buf[(idx + 1) % P]; buf[idx] = (a + b) * 0.5 * 0.994; idx = (idx + 1) % P;
    const env = Math.min(1, n / 40) * (n > len - 2000 ? (len - n) / 2000 : 1);
    out(i0 + n, a * vel * env, gl, gr, 0.3);
  }
}
function theremin(pts, vel, pan = 0) {
  const [gl, gr] = panG(pan), t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  let ph = 0;
  for (let i = Math.floor(t0 * SR); i < Math.floor(t1 * SR) && i < N; i++) {
    const t = i / SR; let k = 0; while (k < pts.length - 2 && pts[k + 1][0] < t) k++;
    const [ta, ma] = pts[k], [tb, mb] = pts[k + 1]; let u = Math.min(1, Math.max(0, (t - ta) / (tb - ta))); u = u * u * (3 - 2 * u);
    const f = mtof(ma + (mb - ma) * u) * (1 + 0.012 * Math.sin(TAU * 5.8 * t));
    ph += f / SR; ph -= Math.floor(ph);
    const env = Math.min(1, (t - t0) / 0.6, (t1 - t) / 0.8);
    out(i, (Math.sin(TAU * ph) + 0.12 * Math.sin(2 * TAU * ph)) * vel * env, gl, gr, 0.7);
  }
}
function clop(t0, vel, alt) {
  const [gl, gr] = panG(0.45), i0 = Math.floor(t0 * SR), f1 = alt ? 610 : 520;
  for (let n = 0; n < SR * 0.12 && i0 + n < N; n++) {
    const tt = n / SR;
    const v = (Math.sin(TAU * f1 * tt) * 0.6 + Math.sin(TAU * f1 * 2.3 * tt) * 0.25) * Math.exp(-tt / 0.02) + (rnd() * 2 - 1) * Math.exp(-tt / 0.003) * 0.5;
    out(i0 + n, v * vel, gl, gr, 0.25);
  }
}
function timp(t0, m, vel) {
  const f = mtof(m), [gl, gr] = panG(-0.1), i0 = Math.floor(t0 * SR); let ph = 0;
  for (let n = 0; n < SR * 1.6 && i0 + n < N; n++) {
    const tt = n / SR; ph += f * (1 + 0.06 * Math.exp(-tt / 0.05)) / SR;
    const v = (Math.sin(TAU * ph) + 0.3 * Math.sin(TAU * ph * 1.5)) * Math.exp(-tt / 0.55) + (rnd() * 2 - 1) * Math.exp(-tt / 0.01) * 0.25;
    out(i0 + n, v * vel, gl, gr, 0.35);
  }
}
function boom(t0, vel) {
  const i0 = Math.floor(t0 * SR); let ph = 0, lp = 0;
  for (let n = 0; n < SR * 2.2 && i0 + n < N; n++) {
    const tt = n / SR; const f = 32 + 48 * Math.exp(-tt / 0.12); ph += f / SR;
    lp += ((rnd() * 2 - 1) - lp) * 0.08;
    const v = Math.sin(TAU * ph) * Math.exp(-tt / 0.6) * 1.0 + lp * Math.exp(-tt / 0.3) * 1.6;
    out(i0 + n, Math.tanh(v * 1.5) * vel, 0.707, 0.707, 0.4);
  }
}
function jingle(t0, vel) {
  for (let h = 0; h < 5; h++) {
    const th = t0 + h * 0.007 + rnd() * 0.01, i0 = Math.floor(th * SR), [gl, gr] = panG(-0.4 + rnd() * 0.8);
    const fs_ = [4200 + rnd() * 2500, 6100 + rnd() * 2500, 8000 + rnd() * 2000];
    for (let n = 0; n < SR * 0.09 && i0 + n < N; n++) {
      const tt = n / SR; let v = 0; for (const f of fs_) v += Math.sin(TAU * f * tt); v *= Math.exp(-tt / 0.03) / 3;
      out(i0 + n, v * vel * (0.5 + rnd() * 0.5), gl, gr, 0.3);
    }
  }
}

// ---------- the score
const CH = { Dm: [50, 57, 62, 65], A: [45, 57, 61, 64], Bb: [46, 58, 62, 65], Gm: [43, 55, 58, 62], A7: [45, 55, 61, 64], D: [50, 57, 62, 66], G: [43, 59, 62, 67], Em: [40, 55, 59, 64] };
const HI = { Dm: [74, 77, 81, 86], A: [73, 76, 81, 85], Bb: [74, 77, 82, 86], Gm: [74, 79, 82, 86], A7: [73, 76, 79, 81], D: [74, 78, 81, 86], G: [74, 79, 83, 86], Em: [76, 79, 83, 88] };
// bar -> [[chord, startBeat, beats]]
const PROG = { 1: [['Dm', 0, 4]], 2: [['A', 0, 4]], 3: [['Dm', 0, 4]], 4: [['Bb', 0, 4]], 5: [['Gm', 0, 4]], 6: [['A', 0, 4]], 7: [['Dm', 0, 4]], 8: [['Bb', 0, 4]], 9: [['Gm', 0, 4]], 10: [['A', 0, 4]], 11: [['Bb', 0, 4]], 12: [['A7', 0, 3]], 13: [['D', 0, 4]], 14: [['G', 0, 4]], 15: [['Em', 0, 2], ['A', 2, 2]], 16: [['D', 0, 4]] };
// melody: bar, beat, beats, midi
const MEL_A = [[3, 0, 1, 69], [3, 1, 1, 74], [3, 2, .5, 77], [3, 2.5, .5, 76], [3, 3, 1, 74],
  [4, 0, 1.5, 77], [4, 1.5, .5, 74], [4, 2, 1, 70], [4, 3, 1, 74],
  [5, 0, 1, 79], [5, 1, .5, 77], [5, 1.5, .5, 76], [5, 2, 1, 74], [5, 3, 1, 70],
  [6, 0, 1.5, 73], [6, 1.5, .5, 76], [6, 2, 2, 69]];
const MEL_B = [[7, 0, 1, 69], [7, 1, 1, 74], [7, 2, .5, 77], [7, 2.5, .5, 76], [7, 3, 1, 74],
  [8, 0, 1, 77], [8, 1, .5, 79], [8, 1.5, .5, 77], [8, 2, 1, 74], [8, 3, 1, 70],
  [9, 0, 1, 67], [9, 1, 1, 70], [9, 2, 1, 74], [9, 3, 1, 73],
  [10, 0, 1, 76], [10, 1, .5, 74], [10, 1.5, .5, 73], [10, 2, 2, 69],
  [11, 0, 1, 74], [11, 1, 1, 77], [11, 2, 1.5, 82], [11, 3.5, .5, 81],
  [12, 0, 1, 79], [12, 1, 1, 76], [12, 2, 1, 73]];
const MEL_C = [[13, 0, 1, 78], [13, 1, 1, 81], [13, 2, 1, 86], [13, 3, .5, 85], [13, 3.5, .5, 83],
  [14, 0, 1.5, 83], [14, 1.5, .5, 81], [14, 2, 1, 79], [14, 3, 1, 83],
  [15, 0, 1, 79], [15, 1, 1, 78], [15, 2, 1, 76], [15, 3, 1, 73],
  [16, 0, 4, 74]];

// intro: celesta arpeggios + string pad + a ghostly theremin
for (const [bar, vel] of [[1, 0.10], [2, 0.11]]) {
  const [ch] = PROG[bar][0]; const hi = HI[ch]; const pat = [0, 1, 2, 3, 2, 1, 2, 1];
  pat.forEach((p, i) => bell(hi[p], bt(bar, i * 0.5), vel * (i === 0 ? 1.3 : 1), 0.3, 0.8));
}
theremin([[0.8, 69], [2.2, 74], [3.4, 72], [4.6, 69], [5.9, 65]], 0.05, -0.3);
// pads for every bar
for (let bar = 1; bar <= 16; bar++) {
  for (const [ch, b0, nb] of PROG[bar]) {
    let vel = bar <= 2 ? 0.05 : bar <= 8 ? 0.055 : bar <= 10 ? 0.06 : bar <= 12 ? 0.07 + (bar - 11) * 0.02 : 0.07;
    let dur = nb * BEAT + 0.05;
    if (bar === 12) dur = STOMP - bt(12, 0) - 0.05;
    if (bar === 16) dur = DUR - bt(16, 0) - 1.2;
    CH[ch].forEach((m, k) => strings(m, bt(bar, b0), dur, vel * (k === 0 ? 1.2 : 1), -0.5 + k * 0.33, { att: 0.35, rel: bar === 16 ? 1.1 : 0.5, voices: 2 }));
  }
}
// melody A on glockenspiel, B on strings (+ soft bells), C on strings + bells
for (const [bar, b, d, m] of MEL_A) bell(m, bt(bar, b), 0.30, 0.15, 1.0);
for (const [bar, b, d, m] of MEL_B) { strings(m, bt(bar, b), d * BEAT, 0.28 + (bar >= 11 ? 0.04 : 0), 0.1, { att: 0.12, rel: 0.35 }); bell(m, bt(bar, b), 0.08, 0.2, 0.7); }
for (const [bar, b, d, m] of MEL_C) {
  const dd = bar === 16 ? DUR - bt(16, 0) - 1.4 : d * BEAT;
  strings(m, bt(bar, b), dd, 0.22, 0.05, { att: 0.1, rel: bar === 16 ? 1.2 : 0.35 });
  bell(m, bt(bar, b), 0.17, -0.1, bar === 16 ? 2 : 1);
  strings(m - 12, bt(bar, b), dd, 0.09, -0.3, { att: 0.15, rel: 0.5, voices: 2 });
}
// silly-walk pizzicato bass (bars 3-12): root, fifth, octave, fifth
for (let bar = 3; bar <= 12; bar++) {
  const [ch] = PROG[bar][0]; const r = CH[ch][0] - 12 + (CH[ch][0] < 45 ? 12 : 0);
  [0, 7, 12, 7].forEach((iv, k) => { if (bar === 12 && k === 3) return; pizz(r + iv, bt(bar, k), 0.42, -0.2); });
  pizz(r + 12 + 7, bt(bar, 1.5), 0.15, 0.3, 0.4); // hiccup off-beat
}
// celesta counter-arpeggios bars 7-10 and 13-16
for (const bar of [7, 8, 9, 10, 13, 14, 15, 16]) {
  const pat = [0, 1, 2, 3, 2, 1, 2, 1];
  pat.forEach((p, i) => {
    const beat = i * 0.5; const seg = PROG[bar].find(([, b0, nb]) => beat >= b0 && beat < b0 + nb); if (!seg) return;
    if (bar === 16 && i > 3) return;
    bell(HI[seg[0]][p] + (bar >= 13 ? 12 : 0), bt(bar, beat), bar >= 13 ? 0.06 : 0.07, 0.45, 0.6);
  });
}
// spooky rabbit section: low tremolo, theremin, a sting when the eyes ignite
strings(50, bt(9, 0), 5.8, 0.07, -0.4, { att: 0.6, rel: 0.6, trem: 1, voices: 2 });
strings(45, bt(9, 0), 5.8, 0.07, -0.6, { att: 0.6, rel: 0.6, trem: 1, voices: 2 });
strings(56, RABBIT_GLOW, 1.4, 0.07, 0.5, { att: 0.05, rel: 0.8 }); strings(63, RABBIT_GLOW, 1.4, 0.05, 0.5, { att: 0.05, rel: 0.8 });
bell(87, RABBIT_GLOW, 0.06, 0.6, 1.2); bell(80, RABBIT_GLOW + 0.02, 0.06, 0.6, 1.2);
theremin([[24.3, 62], [25.3, 68], [26.6, 67], [28.0, 61], [29.6, 62]], 0.045, 0.3);
// tension and the stomp
timp(bt(11, 0), 45, 0.25); timp(bt(11, 2), 45, 0.2); timp(bt(12, 0), 45, 0.28);
for (let t = 33.6; t < STOMP - 0.05; t += 0.075) timp(t, 45, 0.04 + 0.2 * (t - 33.6) / (STOMP - 33.6));
boom(STOMP, 0.55);
for (const m of [38, 50, 57, 62]) bell(m, STOMP + 0.01, 0.12, 0, 1.6);
// reveal: shimmer up when the tree springs, burst when the star ignites
[62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => bell(m, 36.25 + i * 0.09, 0.07, -0.5 + i * 0.13, 0.8));
[74, 78, 81, 86, 90, 93, 98].forEach((m, i) => bell(m, STAR + i * 0.055, 0.10, -0.4 + i * 0.13, 1.0));
// sleigh bells from bar 13 on
for (let t = bt(13, 0); t < 48.5; t += BEAT / 2) jingle(t, ((t - bt(13, 0)) / BEAT) % 1 < 0.01 ? 0.055 : 0.03);
// final bell chord
for (const m of [62, 66, 69, 74, 86]) bell(m, bt(16, 0), 0.1, 0, 2);
bell(86, 48.0, 0.08, 0.3, 2);
// coconut "hooves"
clopTimes().forEach((t, i) => clop(t, t > 38 ? 0.12 : 0.22, i % 2));

// ---------- reverb (Freeverb-style) on the send bus
function reverb(inp, offs) {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((d) => ({ b: new Float32Array(d + offs), i: 0, lp: 0 }));
  const aps = [556, 441, 341].map((d) => ({ b: new Float32Array(d + offs), i: 0 }));
  const o = new Float32Array(N);
  for (let n = 0; n < N; n++) {
    const x = inp[n] * 0.2; let s = 0;
    for (const c of combs) { const y = c.b[c.i]; c.lp = y * 0.7 + c.lp * 0.3; c.b[c.i] = x + c.lp * 0.84; c.i = (c.i + 1) % c.b.length; s += y; }
    for (const a of aps) { const bo = a.b[a.i]; const y = -s + bo; a.b[a.i] = s + bo * 0.5; a.i = (a.i + 1) % a.b.length; s = y; }
    o[n] = s;
  }
  return o;
}
const WL = reverb(SL, 0), WR = reverb(SR_, 23);
let peak = 0;
const mixL = new Float32Array(N), mixR = new Float32Array(N);
for (let n = 0; n < N; n++) {
  const t = n / SR, fade = Math.min(1, t / 0.05, (DUR - t) / 0.6);
  mixL[n] = (L[n] + WL[n] * 0.9) * fade; mixR[n] = (R[n] + WR[n] * 0.9) * fade;
  peak = Math.max(peak, Math.abs(mixL[n]), Math.abs(mixR[n]));
}
const g = 0.89 / peak;
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVE', 8); pcm.write('fmt ', 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let n = 0; n < N; n++) {
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixL[n] * g)) * 32767), 44 + n * 4);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mixR[n] * g)) * 32767), 46 + n * 4);
}
fs.writeFileSync(process.argv[2] || 'music.wav', pcm);
console.error(`music: ${DUR}s, peak gain ${g.toFixed(3)}`);
