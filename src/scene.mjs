// Door 24 — "Christmas Eve, spooky, frog, absurd sketch-comedy" scene renderer.
// Usage:  node src/scene.mjs            -> raw rgb24 frames on stdout (1080x1080, 24 fps)
//         node src/scene.mjs --still 12.5,40 outdir   -> PPM stills for inspection
import fs from 'node:fs';
import { W, H, setBuf, fill, fillO, glow, fillBelow, circle, ellipse, capsule, rbox, poly, halfDisc, offset, union, rotated, stroke, clamp, lerp, smooth, mix3, rng } from './gfx.mjs';
import { FPS, DUR, STOMP, FOOT_LIFT, FOOT_GONE, TREE_LIT, STAR, RABBIT_GLOW, clopTimes } from './timeline.mjs';

const TAU = Math.PI * 2;
const SNOW = [0.80, 0.85, 0.97];
const SIL = [0.045, 0.04, 0.08];
const h1 = (x) => 600 + 28 * Math.sin(x * 0.006 + 1) + 16 * Math.sin(x * 0.017 + 2);
const h2 = (x) => 655 - 78 * Math.exp(-(((x - 390) / 250) ** 2)) + 8 * Math.sin(x * 0.011);
const h3 = (x) => 748 + 18 * Math.sin(x * 0.005 + 0.5) + 8 * Math.sin(x * 0.013);
const MOON = { x: 790, y: 215, r: 100 };
const DOOR = { x: 396.5, y: 562, hw: 23.5, hh: 43 };

// ------------------------------------------------------------- door number 24
function drawDoorNumber(cx, cy, hgt) {
  const s = hgt / 24; // glyphs designed in a 12x24 box
  const gold = [0.93, 0.74, 0.33], shade = [0.13, 0.06, 0.04];
  const two = [];
  for (let a = -Math.PI; a <= Math.PI * 0.25 + 1e-6; a += Math.PI / 10) two.push(6 + 6 * Math.cos(a), 6.5 + 6.5 * Math.sin(a));
  two.push(0.5, 24, 12, 24);
  const four = [[9.5, 0, 0, 16.5, 13, 16.5], [9.5, 0, 9.5, 24]];
  const ox2 = cx - 13.5 * s, ox4 = cx + 1.5 * s, oy = cy - 12 * s;
  const tr = (pts, ox, dx, dy) => pts.map((v, i) => (i % 2 ? oy + v * s + dy : ox + v * s + dx));
  for (const [dx, dy, col] of [[0.9, 1.1, shade], [0, 0, gold]]) {
    stroke(tr(two, ox2, dx, dy), 1.45 * s, col);
    for (const p of four) stroke(tr(p, ox4, dx, dy), 1.45 * s, col);
  }
}

// ------------------------------------------------------------- static background
function branchTree(R, x, y, ang, len, r, depth, out) {
  let cx = x, cy = y, a = ang;
  for (let k = 0; k < 3; k++) {
    a += (R() - 0.5) * 0.7; const nx = cx + Math.cos(a) * len / 3, ny = cy + Math.sin(a) * len / 3;
    const rr = r * (1 - k * 0.12); out.push([cx, cy, nx, ny, rr]); cx = nx; cy = ny;
  }
  if (depth <= 0) return;
  const n = R() < 0.35 ? 3 : 2;
  for (let i = 0; i < n; i++) branchTree(R, cx, cy, a + (i - (n - 1) / 2) * (0.75 + R() * 0.4) + (R() - 0.5) * 0.3, len * (0.62 + R() * 0.16), r * 0.66, depth - 1, out);
}
function gravestone(cx, by, hw, hh, ang) {
  const top = by - hh;
  return rotated(union(rbox(cx, by - (hh - hw) / 2, hw, (hh - hw) / 2, 2), circle(cx, top + hw, hw)), cx, by, ang);
}
function drawGrave(cx, by, hw, hh, ang) {
  fill(ellipse(cx + 6, by + 4, hw * 1.7, 9), [0.30, 0.34, 0.55], 0.55, 5);
  fillO(gravestone(cx, by, hw, hh, ang), [0.36, 0.38, 0.50], [0.12, 0.12, 0.2], 2.5);
  fill(rotated(rbox(cx - hw * 0.35, by - hh * 0.55, hw * 0.25, hh * 0.32, 4), cx, by, ang), [0.30, 0.32, 0.44], 0.6);
  fill(rotated(ellipse(cx, by - hh + hw * 0.35, hw * 0.95, 7), cx, by, ang), SNOW);
  fill(ellipse(cx, by + 2, hw * 1.5, 8), SNOW);
}

function buildBG() {
  const bg = new Float32Array(W * H * 3); setBuf(bg);
  // sky gradient
  for (let y = 0; y < H; y++) {
    const t = y / 640;
    const c = t < 0.55 ? mix3([0.015, 0.02, 0.075], [0.06, 0.055, 0.17], t / 0.55) : mix3([0.06, 0.055, 0.17], [0.20, 0.13, 0.30], clamp((t - 0.55) / 0.45, 0, 1));
    for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; bg[i] = c[0]; bg[i + 1] = c[1]; bg[i + 2] = c[2]; }
  }
  // stars
  const R = rng(7);
  for (let k = 0; k < 170; k++) {
    const x = R() * W, y = R() * 560; if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 30 || y > h1(x) - 30) continue;
    const r = 0.5 + R() * 1.1; fill(circle(x, y, r), [0.85, 0.85, 1.0], 0.5 + R() * 0.5);
  }
  // moon
  glow(MOON.x, MOON.y, 380, [0.22, 0.22, 0.30], 0.55);
  glow(MOON.x, MOON.y, 170, [0.5, 0.48, 0.4], 0.35);
  fill(circle(MOON.x, MOON.y, MOON.r), (x, y) => { const t = clamp((x - MOON.x + y - MOON.y) / (2.8 * MOON.r) + 0.5, 0, 1); return mix3([1.0, 0.97, 0.84], [0.86, 0.82, 0.70], t); });
  for (const [dx, dy, r] of [[-30, -25, 18], [25, 20, 24], [-10, 45, 11], [42, -38, 10], [-48, 18, 9]]) fill(circle(MOON.x + dx, MOON.y + dy, r), [0.80, 0.76, 0.64], 0.35, 3);
  // far hills
  fillBelow(h1, (x, y) => mix3([0.24, 0.27, 0.46], [0.15, 0.17, 0.33], clamp((y - 560) / 160, 0, 1)));
  // big twisted tree (right) — base hidden by foreground snow
  const segs = []; branchTree(rng(11), 965, 800, -Math.PI / 2 - 0.12, 230, 17, 5, segs);
  for (const [a, b, c, d, r] of segs) fill(capsule(a, b, c, d, r), SIL);
  // mid hill
  fillBelow(h2, (x, y) => mix3([0.50, 0.55, 0.76], [0.33, 0.37, 0.58], clamp((y - 570) / 140, 0, 1)));
  // cottage ---------------------------------------------------------
  glow(395, 610, 190, [0.9, 0.55, 0.25], 0.10);
  fillO(rbox(467, 405, 14, 36, 2), [0.20, 0.13, 0.15], SIL, 2);          // chimney
  fill(capsule(450, 371, 484, 371, 6), SNOW);
  const wall = [285, 606, 497, 606, 489, 470, 292, 462];
  fillO(poly(wall), (x, y) => mix3([0.25, 0.17, 0.20], [0.17, 0.11, 0.15], clamp((y - 462) / 144, 0, 1)), SIL, 2.5);
  for (let k = 0; k < 6; k++) fill(capsule(292, 482 + k * 22, 490, 486 + k * 22, 0.9), [0.12, 0.08, 0.11], 0.6); // planks
  fillO(poly([258, 480, 522, 488, 412, 350, 396, 347]), [0.11, 0.08, 0.13], SIL, 2.5);             // roof
  stroke([258, 478, 396, 345, 412, 348, 522, 486], 8, SNOW);
  const R2 = rng(5);
  for (let k = 0; k < 16; k++) { const x = 270 + k * 15.5 + R2() * 4, y = 481 + (x - 258) * 0.03; const l = 6 + R2() * 16; fill(poly([x - 3, y, x + 3, y, x, y + l]), [0.75, 0.84, 0.98], 0.9); }
  for (const [cx, cy] of [[327, 521], [456, 518]]) {             // windows
    fillO(rbox(cx, cy, 23, 25, 4), (x, y) => mix3([1.0, 0.83, 0.42], [0.95, 0.52, 0.18], clamp((y - cy + 25) / 50, 0, 1)), [0.10, 0.06, 0.08], 3);
    fill(capsule(cx, cy - 25, cx, cy + 25, 2), [0.12, 0.07, 0.08]); fill(capsule(cx - 23, cy, cx + 23, cy, 2), [0.12, 0.07, 0.08]);
    fill(capsule(cx - 27, cy + 27, cx + 27, cy + 27, 4), SNOW);
  }
  // wreath on the left window
  for (let a = 0; a < TAU; a += TAU / 14) fill(circle(327 + 13 * Math.cos(a), 521 + 13 * Math.sin(a), 5.5), [0.10, 0.35, 0.16]);
  fill(circle(327, 534, 3.5), [0.85, 0.12, 0.15]);
  // door with the number
  fillO(union(rbox(DOOR.x, DOOR.y + 8, DOOR.hw, DOOR.hh - 8, 2), circle(DOOR.x, DOOR.y - DOOR.hh + DOOR.hw, DOOR.hw)), [0.33, 0.18, 0.11], [0.08, 0.04, 0.04], 3);
  for (const dx of [-11, 0, 11]) fill(capsule(DOOR.x + dx, DOOR.y - 28, DOOR.x + dx, DOOR.y + 48, 0.8), [0.22, 0.11, 0.07], 0.8);
  fill(circle(DOOR.x + 14, DOOR.y + 12, 2.6), [0.93, 0.74, 0.33]);
  drawDoorNumber(DOOR.x, DOOR.y - 12, 19);
  fill(ellipse(392, 606, 140, 12), SNOW, 0.95, 2);
  // small crooked tree, left
  const segs2 = []; branchTree(rng(23), 70, 790, -Math.PI / 2 + 0.15, 150, 11, 4, segs2);
  for (const [a, b, c, d, r] of segs2) fill(capsule(a, b, c, d, r), SIL);
  // foreground snow
  fillBelow(h3, (x, y) => mix3([0.62, 0.67, 0.86], [0.36, 0.40, 0.62], clamp((y - 740) / 340, 0, 1)));
  glow(960, 790, 120, [0.0, 0.0, 0.0], 0);
  fill(ellipse(965, 770, 60, 12), SNOW, 0.9, 3);
  fill(ellipse(70, 780, 40, 9), SNOW, 0.9, 3);
  // static graves
  drawGrave(180, 800, 22, 62, -0.12);
  drawGrave(690, 792, 20, 54, 0.1);
  // sparkles in the snow
  const R3 = rng(99);
  for (let k = 0; k < 140; k++) { const x = R3() * W, y = 760 + R3() * 320; if (y < h3(x) + 4) continue; fill(circle(x, y, 0.7 + R3() * 0.8), [0.9, 0.95, 1.0], 0.5); }
  return bg;
}

// ------------------------------------------------------------- characters
function legIK(hx, hy, fx, fy, a) {
  let dx = fx - hx, dy = fy - hy; let d = Math.sqrt(dx * dx + dy * dy) || 1e-3; const maxd = 2 * a - 0.5;
  if (d > maxd) { const k = maxd / d; dx *= k; dy *= k; fx = hx + dx; fy = hy + dy; d = maxd; }
  const h = Math.sqrt(Math.max(0, a * a - d * d / 4)); let px = -dy / d, py = dx / d; if (px < 0) { px = -px; py = -py; }
  return { kx: hx + dx / 2 + px * h, ky: hy + dy / 2 + py * h, fx, fy };
}

function drawFrog(st, t) {
  const s = st.s, x0 = st.x + (st.shiver ? Math.sin(t * 70) * 2.2 * st.shiver : 0), y0 = st.y - (st.jump || 0);
  const X = (lx) => x0 + lx * s, Y = (ly) => y0 + ly * s;
  const G = [0.34, 0.68, 0.27], GD = [0.20, 0.45, 0.17], OUT = [0.05, 0.13, 0.07], BL = [0.82, 0.89, 0.60];
  const bob = st.bob || 0, w = st.walk;
  fill(ellipse(st.x, st.y + 3, 70 * s * (1 - 0.003 * (st.jump || 0)), 10 * s), [0.22, 0.25, 0.45], 0.5, 5);
  const legs = [{ hx: -13, ph: st.phase + 0.5, col: GD }, { hx: 13, ph: st.phase, col: G }];
  const legGeo = legs.map((L) => {
    const p = ((L.ph % 1) + 1) % 1; let fx, fy;
    if (p < 0.5) { const q = p / 0.5; fx = 30 - 60 * q; fy = 0; } else { const q = (p - 0.5) / 0.5; const sq = Math.sin(Math.PI * q); fx = -30 + 60 * q + 60 * sq; fy = -112 * Math.pow(sq, 1.15); }
    const ix = L.hx * 1.3 + (st.dance ? Math.sin(t * 8.4 + (L.hx > 0 ? 0 : Math.PI)) * 6 : 0);
    const iy = st.dance ? -Math.max(0, Math.sin(t * 8.4 + (L.hx > 0 ? 0 : Math.PI))) * 14 : 0;
    fx = lerp(ix, fx, w); fy = lerp(iy, fy, w);
    const hy = -72 + bob; const k = legIK(L.hx, hy, fx, fy, 44);
    return { ...k, hx: L.hx, hy, col: L.col };
  });
  const drawLeg = (g) => {
    fillO(capsule(X(g.hx), Y(g.hy), X(g.kx), Y(g.ky), 12 * s), g.col, OUT, 2.2 * s);
    fillO(capsule(X(g.kx), Y(g.ky), X(g.fx), Y(g.fy), 9.5 * s), g.col, OUT, 2.2 * s);
    fillO(ellipse(X(g.fx + 11), Y(g.fy - 4), 21 * s, 7.5 * s), g.col, OUT, 2 * s);
  };
  // back arm
  const ph = st.phase * TAU;
  let bhx = lerp(-40, -52, w), bhy = lerp(-100, -150 - 28 * Math.sin(ph), w);
  if (st.dance) { bhx = -50; bhy = -205 + 14 * Math.sin(t * 8.4); }
  if (st.armsUp) { bhx = lerp(bhx, -46, st.armsUp); bhy = lerp(bhy, -215, st.armsUp); }
  fillO(capsule(X(-24), Y(-140 + bob), X(bhx), Y(bhy + bob), 8.5 * s), GD, OUT, 2.2 * s);
  fillO(circle(X(bhx), Y(bhy + bob), 9 * s), GD, OUT, 2 * s);
  drawLeg(legGeo[0]);
  // body
  fillO(ellipse(X(0), Y(-112 + bob), 44 * s, 50 * s), G, OUT, 2.6 * s);
  fill(ellipse(X(5), Y(-102 + bob), 30 * s, 36 * s), BL);
  drawLeg(legGeo[1]);
  // scarf
  fillO(capsule(X(-36), Y(-150 + bob), X(36), Y(-152 + bob), 9 * s), [0.80, 0.12, 0.16], [0.30, 0.03, 0.06], 2 * s);
  const fl = Math.sin(t * 5) * 6;
  fillO(capsule(X(-26), Y(-148 + bob), X(-48 - w * 14), Y(-118 + bob + fl), 7 * s), [0.80, 0.12, 0.16], [0.30, 0.03, 0.06], 2 * s);
  for (const k of [-24, -8, 8, 24]) fill(capsule(X(k), Y(-158 + bob), X(k + 3), Y(-144 + bob), 2.2 * s), [0.96, 0.9, 0.85], 0.9);
  // head
  const hb = bob - (st.lookUp || 0) * 6;
  fillO(ellipse(X(0), Y(-184 + hb), 57 * s, 37 * s), G, OUT, 2.6 * s);
  fill(ellipse(X(-34), Y(-172 + hb), 9 * s, 5 * s), [0.95, 0.52, 0.52], 0.55, 2);
  fill(ellipse(X(36), Y(-172 + hb), 9 * s, 5 * s), [0.95, 0.52, 0.52], 0.55, 2);
  const mo = st.mouthOpen || 0;
  if (mo > 0.05) fillO(ellipse(X(2), Y(-170 + hb), 16 * s, 9 * mo * s + 2), [0.45, 0.08, 0.12], OUT, 2 * s);
  else { const m = []; for (let k = -38; k <= 38; k += 6.33) m.push(X(k), Y(-170 + hb - ((k / 38) ** 2) * 7)); stroke(m, 2.1 * s, OUT); }
  fill(circle(X(-8), Y(-194 + hb), 2 * s), OUT); fill(circle(X(8), Y(-194 + hb), 2 * s), OUT);
  // santa hat (behind the eye bulges)
  const hs = Math.sin(t * 3.1) * 4;
  fillO(poly([X(-20), Y(-207 + hb), X(28), Y(-211 + hb), X(46 + hs), Y(-266 + hb)]), [0.82, 0.10, 0.14], [0.28, 0.02, 0.05], 2.2 * s);
  fill(capsule(X(-22), Y(-208 + hb), X(30), Y(-212 + hb), 7 * s), [0.97, 0.96, 0.94]);
  fill(circle(X(46 + hs), Y(-266 + hb), 9 * s), [0.97, 0.96, 0.94]);
  // eyes
  const lx = st.lookX || 0, ly = (st.lookY || 0) - (st.lookUp || 0);
  for (const ex of [-24, 24]) {
    fillO(circle(X(ex), Y(-213 + hb), 19 * s), G, OUT, 2.4 * s);
    fill(circle(X(ex), Y(-214 + hb), 14.5 * s), [0.98, 0.98, 0.96]);
    if (st.blink) { fill(circle(X(ex), Y(-214 + hb), 15.5 * s), G); fill(capsule(X(ex - 12), Y(-212 + hb), X(ex + 12), Y(-212 + hb), 1.8 * s), OUT); }
    else {
      const pr = (st.pupil || 6.5) * s;
      fill(circle(X(ex + lx * 6), Y(-214 + hb + ly * 6), pr), [0.05, 0.05, 0.07]);
      fill(circle(X(ex + lx * 6 + 2.2), Y(-214 + hb + ly * 6 - 2.6), 2.2 * s), [1, 1, 1]);
    }
  }
  // front arm + lantern
  let hx = 58, hy = -112;
  if (st.dance) { hx = 56; hy = -150 + 20 * Math.sin(t * 8.4 + 1.5); }
  if (st.armsUp) { hx = lerp(hx, 46, st.armsUp); hy = lerp(hy, -200, st.armsUp); }
  hy += bob;
  fillO(capsule(X(24), Y(-140 + bob), X(hx), Y(hy), 8.5 * s), G, OUT, 2.2 * s);
  const sw = 0.35 * Math.sin(t * 2.2) + (st.walk ? 0.25 * Math.sin(ph) : 0);
  const lcx = X(hx) + Math.sin(sw) * 26 * s, lcy = Y(hy) + Math.cos(sw) * 26 * s;
  fill(capsule(X(hx), Y(hy), lcx, lcy - 12 * s, 1.5 * s), [0.15, 0.12, 0.1]);
  fillO(rbox(lcx, lcy, 10 * s, 13 * s, 2 * s, -sw), [0.95, 0.78, 0.40], [0.18, 0.12, 0.06], 2.2 * s);
  fill(rbox(lcx, lcy, 6 * s, 9 * s, 1.5 * s, -sw), [1.0, 0.95, 0.70]);
  fill(circle(X(hx), Y(hy), 9 * s), G);
  const flick = 0.85 + 0.15 * Math.sin(t * 23) * Math.sin(t * 7.3);
  glow(lcx, lcy, 120 * s, [1.0, 0.65, 0.28], 0.38 * flick);
}

function drawKnight(k, t) {
  const s = k.s, fl = -1, x0 = k.x + (k.tremble ? Math.sin(t * 80) * 2.5 * k.tremble : 0), y0 = k.y - (k.bounce || 0);
  const X = (lx) => x0 + lx * s * fl, Y = (ly) => y0 + ly * s;
  const M = [0.62, 0.65, 0.74], MD = [0.42, 0.44, 0.54], OUT = [0.08, 0.08, 0.13];
  fill(ellipse(k.x, k.y + 3, 55 * s, 10 * s), [0.22, 0.25, 0.45], 0.5, 5);
  const lp = k.legPh * TAU, g = k.gallop;
  const legs = [[-9, Math.PI, MD], [9, 0, M]].map(([hx, off, col]) => {
    const sn = Math.sin(lp + off);
    const fx = hx * 0.6 + g * 16 * sn, fy = -g * Math.max(0, Math.cos(lp + off)) * 26;
    return { ...legIK(hx, -80, fx, fy, 41), hx, col };
  });
  const leg = (q) => {
    fillO(capsule(X(q.hx), Y(-80), X(q.kx), Y(q.ky), 10 * s), q.col, OUT, 2 * s);
    fillO(capsule(X(q.kx), Y(q.ky), X(q.fx), Y(q.fy), 9 * s), q.col, OUT, 2 * s);
    fillO(ellipse(X(q.fx + 9), Y(q.fy - 5), 15 * s, 7 * s), q.col, OUT, 2 * s);
  };
  leg(legs[0]);
  // torso
  fillO(rbox(X(0), Y(-124), 29 * s, 38 * s, 12 * s), M, OUT, 2.4 * s);
  fill(rbox(X(3), Y(-116), 21 * s, 40 * s, 5 * s), [0.52, 0.10, 0.15]);
  fill(capsule(X(-24), Y(-100), X(25), Y(-100), 4 * s), [0.32, 0.20, 0.10]);
  leg(legs[1]);
  // helmet
  fillO(rbox(X(3), Y(-188), 22 * s, 26 * s, 7 * s), M, OUT, 2.4 * s);
  fill(rbox(X(-6), Y(-188), 6 * s, 22 * s, 3 * s), [0.78, 0.80, 0.88], 0.5);
  fill(capsule(X(8), Y(-192), X(25), Y(-192), 2.6 * s), [0.05, 0.05, 0.08]);
  fill(capsule(X(18), Y(-180), X(18), Y(-168), 1.4 * s), [0.05, 0.05, 0.08]);
  fillO(ellipse(X(-4), Y(-224), 8 * s, 19 * s, 0.35), [0.85, 0.15, 0.18], [0.3, 0.03, 0.05], 2);
  // coconut halves
  const gap = k.gap, cy = Y(-124), cx = 46;
  const hL = cx - gap / 2 - 6, hR = cx + gap / 2 + 6;
  fillO(capsule(X(-8), Y(-150), X(hL), cy, 7.5 * s), MD, OUT, 2 * s);
  fillO(capsule(X(14), Y(-150), X(hR), cy + 2, 7.5 * s), M, OUT, 2 * s);
  for (const [hx, nx] of [[hL, 1], [hR, -1]]) {
    fillO(halfDisc(X(hx), cy, 14 * s, nx * fl, 0), [0.42, 0.26, 0.12], [0.15, 0.08, 0.03], 2 * s);
    fill(capsule(X(hx), cy - 11 * s, X(hx), cy + 11 * s, 1.8 * s), [0.93, 0.89, 0.80]);
  }
  if (k.clap > 0.05) glow(X(cx), cy, 26, [1, 0.95, 0.8], 0.25 * k.clap);
}

function drawRabbit(r, t) {
  const s = r.s, x0 = r.x, y0 = r.y - (r.hop || 0);
  const X = (lx) => x0 + lx * s * (r.flip || 1), Y = (ly) => y0 + ly * s;
  const Wc = [0.94, 0.95, 1.0], OUT = [0.36, 0.37, 0.52], PINK = [0.96, 0.66, 0.74];
  if (!r.hidden) fill(ellipse(r.x, r.y + 3, 36 * s, 6 * s), [0.22, 0.25, 0.45], 0.5 * clamp(1 - (r.hop || 0) / 40, 0, 1), 4);
  const tw = Math.sin(t * 9) * 0.08 * (r.twitch || 0), f = r.flip || 1;
  fillO(ellipse(X(14), Y(-90), 5.5 * s, 21 * s, (-0.25 + tw) * f), Wc, OUT, 2);
  fill(ellipse(X(14), Y(-88), 2.6 * s, 15 * s, (-0.25 + tw) * f), PINK);
  fillO(ellipse(X(29), Y(-88), 5.5 * s, 21 * s, (0.32 - tw) * f), Wc, OUT, 2);
  fill(ellipse(X(29), Y(-86), 2.6 * s, 15 * s, (0.32 - tw) * f), PINK);
  fillO(circle(X(-29), Y(-30), 8 * s), Wc, OUT, 2);
  fillO(ellipse(X(0), Y(-27), 31 * s, 25 * s), Wc, OUT, 2);
  fillO(circle(X(22), Y(-57), 18 * s), Wc, OUT, 2);
  fillO(ellipse(X(14), Y(-4), 14 * s, 5 * s), Wc, OUT, 2);
  const ec = mix3([0.15, 0.1, 0.2], mix3([1, 0.08, 0.06], [0.98, 0.5, 0.6], r.friendly || 0), r.glow || 0);
  for (const ex of [16, 30]) fill(circle(X(ex), Y(-61), 3.6 * s), ec);
  fill(circle(X(38), Y(-52), 2.6 * s), PINK);
  if ((r.fang || 0) > 0.1) for (const fx of [33, 37]) fill(poly([X(fx - 1.6), Y(-46), X(fx + 1.6), Y(-46), X(fx), Y(-46 + 6 * r.fang)]), [1, 1, 1]);
  const gk = (r.glow || 0) * (1 - 0.6 * (r.friendly || 0));
  glow(X(23), Y(-61), 46 * s, [1.0, 0.1, 0.05], 0.55 * gk * (0.85 + 0.15 * Math.sin(t * 11)));
}

function ghostShape(x, y, s, t, sway) {
  const P = [];
  for (let a = Math.PI; a <= TAU + 1e-6; a += Math.PI / 10) P.push(x + 32 * s * Math.cos(a), y + 32 * s * Math.sin(a));
  P.push(x + 34 * s + sway * 0.4, y + 22 * s, x + 37 * s + sway, y + 46 * s);
  const N = 12;
  for (let i = 0; i <= N; i++) { const u = i / N; P.push(x + (37 - 74 * u) * s + sway, y + (48 + 7 * Math.sin(u * Math.PI * 6 + t * 6)) * s); }
  P.push(x - 34 * s + sway * 0.4, y + 22 * s);
  return poly(P);
}
function drawGhost(g, t) {
  if (g.a <= 0.01) return;
  const s = g.s, x = g.x, y = g.y, sway = Math.sin(t * 1.7 + g.seed) * 7 * s;
  glow(x, y + 10 * s, 95 * s, [0.30, 0.38, 0.62], 0.28 * g.a);
  fill(ghostShape(x, y, s, t + g.seed, sway), (px, py) => mix3([0.95, 0.97, 1.0], [0.72, 0.78, 0.95], clamp((py - y) / (60 * s), 0, 1)), 0.84 * g.a);
  const ex = g.look * 4 * s;
  fill(ellipse(x - 11 * s + ex, y - 3 * s, 5 * s, 8 * s), [0.07, 0.05, 0.14], g.a);
  fill(ellipse(x + 11 * s + ex, y - 3 * s, 5 * s, 8 * s), [0.07, 0.05, 0.14], g.a);
  fill(ellipse(x + ex * 0.6, y + 15 * s, 5.5 * s, (6 + 2 * Math.sin(t * 2 + g.seed)) * s), [0.07, 0.05, 0.14], g.a);
  const tip = Math.sin(t * 2.3 + g.seed) * 5 * s;
  fill(poly([x - 22 * s, y - 22 * s, x + 20 * s, y - 27 * s, x + 30 * s + tip, y - 64 * s]), [0.82, 0.10, 0.14], g.a);
  fill(capsule(x - 24 * s, y - 22 * s, x + 22 * s, y - 27 * s, 6.5 * s), [0.97, 0.96, 0.94], g.a);
  fill(circle(x + 30 * s + tip, y - 64 * s, 7 * s), [0.97, 0.96, 0.94], g.a);
}

function footShape(x, sy, s) {
  const L = (lx, ly) => [x + lx * s, sy + ly * s];
  const pts = [[150, 0], [168, -36], [158, -92], [122, -140], [122, -1400], [12, -1400], [8, -138], [-40, -104], [-110, -82], [-150, -60], [-170, -30], [-158, 0]].flatMap(([a, b]) => L(a, b));
  return poly(pts);
}
function drawFoot(ft) {
  const s = ft.s, x = ft.x, sy = ft.sy;
  if (sy < -10) return;
  const OUT = [0.30, 0.15, 0.10], SK = [0.96, 0.78, 0.64];
  fill(offset(footShape(x + 10, sy + 10, s), 2), [0, 0, 0.05], 0.35, 4);
  fillO(footShape(x, sy, s), (px, py) => mix3(SK, [0.85, 0.62, 0.50], clamp((px - x) / (170 * s), 0, 1) * 0.9), OUT, 4);
  for (const [tx, ty, r] of [[-156, -32, 27], [-116, -62, 17], [-90, -76, 14], [-66, -86, 12], [-45, -94, 10]].reverse()) {
    fillO(circle(x + tx * s, sy + ty * s, r * s), SK, OUT, 3.5);
  }
  fill(ellipse(x - 168 * s, sy - 40 * s, 9 * s, 13 * s, 0.3), [1.0, 0.90, 0.86]);
  fill(capsule(x + 40 * s, sy - 30 * s, x + 120 * s, sy - 34 * s, 2), OUT, 0.5);
  fill(capsule(x + 30 * s, sy - 200 * s, x + 50 * s, sy - 700 * s, 9 * s), [1, 0.92, 0.82], 0.35, 6);
}

function drawTree(tr, t) {
  const x = tr.x, b = tr.y, k = tr.sc ?? 1, sx = Math.max(0.2, k) ** 0.5 * Math.min(1, k + 0.3);
  const X = (o) => x + o * sx, Y = (o) => b + o * k, Rr = (r) => r * Math.min(sx, k + 0.2);
  fillO(rbox(x, Y(-16), Rr(14), 18 * k, 3), [0.35, 0.20, 0.10], SIL, 2);
  const tiers = [[-175, -30, 112], [-238, -118, 86], [-292, -192, 60]];
  tiers.forEach(([ty, by, hw]) => {
    const P = [x, Y(ty), X(hw), Y(by)];
    for (let i = 1; i < 10; i++) { const u = i / 10; P.push(X(hw - 2 * hw * u), Y(by) + ((i % 2) ? 7 : -1) * k); }
    P.push(X(-hw), Y(by));
    fillO(poly(P), (px, py) => mix3([0.12, 0.42, 0.22], [0.05, 0.24, 0.13], clamp((px - X(-hw)) / (2 * hw * sx), 0, 1)), [0.02, 0.10, 0.05], 2.5);
    const S = []; for (let i = 0; i <= 10; i++) { const u = i / 10; S.push(X(-hw * 0.95 + 1.9 * hw * u), Y(by - 3 + ((i % 2) ? 4 : -2))); }
    stroke(S, Rr(4.5), SNOW, 0.95);
    stroke([X(-hw * 0.25), Y(ty + 22), x, Y(ty + 6), X(hw * 0.3), Y(ty + 26)], Rr(3.5), SNOW, 0.9);
  });
  const gl = tr.lit;
  for (const [ax, ay, bx, by] of [[-95, -45, 80, -95], [-70, -130, 60, -165], [-45, -205, 40, -230]]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(X(lerp(ax, bx, u)), Y(lerp(ay, by, u) + Math.sin(u * Math.PI) * 10)); }
    stroke(pts, Rr(2.4), mix3([0.5, 0.42, 0.2], [1.0, 0.85, 0.4], gl));
  }
  const orn = [[-70, -50], [-20, -70], [40, -55], [85, -42], [-45, -100], [10, -112], [60, -125], [-50, -150], [-5, -170], [35, -158], [-30, -215], [25, -205], [0, -248], [-60, -38], [65, -88]];
  const cols = [[0.95, 0.15, 0.18], [1.0, 0.80, 0.25], [0.35, 0.55, 1.0], [0.85, 0.35, 0.95], [0.3, 0.95, 0.6]];
  orn.forEach(([ox, oy], i) => {
    const on = clamp((gl * orn.length - i) * 2, 0, 1) * (0.85 + 0.15 * Math.sin(t * 4 + i * 1.7));
    const c = cols[i % cols.length], ox2 = X(ox), oy2 = Y(oy);
    fillO(circle(ox2, oy2, Rr(7.5)), mix3(c.map((v) => v * 0.35), c, on), [0.05, 0.05, 0.08], 1.6);
    fill(circle(ox2 - 2.2, oy2 - 2.5, Rr(2.2)), [1, 1, 1], 0.4 + 0.5 * on);
    glow(ox2, oy2, 34, c, 0.32 * on);
  });
  const st = tr.star, R5 = Rr(24) * (1 + 0.25 * Math.max(0, 1 - Math.abs(st - 0.15) * 4)), rr = Rr(10), sy = Y(-300);
  const sp = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + Math.sin(t * 0.6) * 0.05; const r = i % 2 ? rr : R5; sp.push(x + r * Math.cos(a), sy + r * Math.sin(a)); }
  fillO(poly(sp), mix3([0.55, 0.45, 0.2], [1.0, 0.88, 0.38], st), [0.25, 0.15, 0.03], 2);
  if (st > 0) {
    glow(x, sy, 170, [1.0, 0.85, 0.45], 0.5 * st * (0.9 + 0.1 * Math.sin(t * 3)));
    const burst = Math.max(0, 1 - (t - STAR) / 1.2);
    if (burst > 0) glow(x, sy, 420 * (1 - burst * 0.5), [1.0, 0.9, 0.6], 0.6 * burst);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + t * 0.3, L = 45 + 10 * Math.sin(t * 3 + i);
      fill(capsule(x + Math.cos(a) * 30, sy + Math.sin(a) * 30, x + Math.cos(a) * L, sy + Math.sin(a) * L, 1.3), [1, 0.92, 0.6], 0.5 * st);
    }
  }
}

function drawSleigh(x, y, t) {
  const s = 0.62, c = SIL;
  for (let d = 0; d < 2; d++) {
    const dx = x + (150 + d * 70) * s, dy = y - d * 14 * s, gp = t * 9 + d;
    fill(ellipse(dx, dy, 24 * s, 9 * s), c);
    fill(capsule(dx + 18 * s, dy - 3 * s, dx + 28 * s, dy - 16 * s, 4 * s), c);
    fill(ellipse(dx + 33 * s, dy - 18 * s, 8 * s, 4.5 * s, 0.3), c);
    stroke([dx + 27 * s, dy - 22 * s, dx + 22 * s, dy - 36 * s, dx + 14 * s, dy - 42 * s], 1.5 * s, c);
    stroke([dx + 22 * s, dy - 36 * s, dx + 28 * s, dy - 44 * s], 1.5 * s, c);
    for (const [lx, ph] of [[-16, 0], [-10, 1], [12, 2.5], [18, 3.5]]) {
      const a = Math.sin(gp + ph) * 0.7; fill(capsule(dx + lx * s, dy + 4 * s, dx + (lx + Math.sin(a) * 14) * s, dy + (4 + Math.cos(a) * 14) * s, 2 * s), c);
    }
  }
  fill(capsule(x + 70 * s, y - 2 * s, x + 150 * s, y - 2 * s, 1 * s), c);
  fill(poly([x - 50 * s, y - 25 * s, x + 50 * s, y - 20 * s, x + 64 * s, y - 2 * s, x + 50 * s, y + 10 * s, x - 40 * s, y + 10 * s]), c);
  stroke([x - 60 * s, y + 18 * s, x + 60 * s, y + 18 * s, x + 76 * s, y + 8 * s], 2 * s, c);
  fill(circle(x + 10 * s, y - 38 * s, 13 * s), c);
  fill(circle(x + 14 * s, y - 56 * s, 9 * s), c);
  fill(poly([x + 6 * s, y - 62 * s, x + 22 * s, y - 62 * s, x - 2 * s, y - 78 * s]), c);
  fill(circle(x - 28 * s, y - 34 * s, 16 * s), c);
}

function drawBat(x, y, t, s) {
  const fl = Math.sin(t * 16) * 0.9;
  const wy = -fl * 16 * s;
  fill(ellipse(x, y, 6 * s, 8 * s), SIL);
  fill(poly([x - 3 * s, y - 2 * s, x - 18 * s, y + wy - 2 * s, x - 30 * s, y + wy * 1.2 + 2 * s, x - 22 * s, y + wy * 0.6 + 5 * s, x - 13 * s, y + wy * 0.4 + 3 * s, x - 4 * s, y + 4 * s]), SIL);
  fill(poly([x + 3 * s, y - 2 * s, x + 18 * s, y + wy - 2 * s, x + 30 * s, y + wy * 1.2 + 2 * s, x + 22 * s, y + wy * 0.6 + 5 * s, x + 13 * s, y + wy * 0.4 + 3 * s, x + 4 * s, y + 4 * s]), SIL);
  fill(poly([x - 5 * s, y - 6 * s, x - 2 * s, y - 13 * s, x, y - 6 * s, x + 2 * s, y - 13 * s, x + 5 * s, y - 6 * s]), SIL);
}

// ------------------------------------------------------------- state over time
const CLOPS = clopTimes();
function clapAmt(t) { let best = 9; for (const c of CLOPS) { const d = Math.abs(t - c); if (d < best) best = d; } return best; }
const easeIO = (u) => u * u * (3 - 2 * u);

const SNOWF = (() => { const R = rng(42), a = []; for (let i = 0; i < 380; i++) { const z = R(); a.push({ x: R() * W, y: R() * H, r: 0.8 + z * 2.6, v: 25 + z * 70, ph: R() * TAU, a: 0.45 + z * 0.5 }); } return a; })();
const PUFF = (() => { const R = rng(77), a = []; for (let i = 0; i < 70; i++) { const ang = Math.PI + R() * Math.PI; a.push({ ang, sp: 160 + R() * 460, r: 5 + R() * 14, up: R() }); } return a; })();
const TWINKLE = (() => { const R = rng(8), a = []; for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * 500; if (Math.hypot(x - MOON.x, y - MOON.y) < 150 || y > h1(x) - 40) continue; a.push({ x, y, ph: R() * TAU, f: 0.8 + R() * 2 }); } return a; })();

function ghostPos(i, t) {
  let x, y, a, look = 0;
  if (i === 0) { x = 760 + 115 * Math.sin(t * 0.45); y = 455 + 28 * Math.sin(t * 1.25); a = smooth(1.5, 4.5, t); look = Math.cos(t * 0.45); }
  else if (i === 1) { x = 165 + 60 * Math.sin(t * 0.6 + 1); y = 525 + 22 * Math.sin(t * 1.1); a = smooth(3.5, 6.5, t); look = Math.cos(t * 0.6 + 1); }
  else { x = 610 + 40 * Math.sin(t * 0.8); y = 665 + 16 * Math.sin(t * 1.6); a = smooth(24, 26.5, t); look = 0.6;
    const fly = smooth(32.6, 34.2, t); x = lerp(x, 1000, fly); y = lerp(y, 260, fly); }
  // finale: circle the tree
  const k = smooth(37.6, 40.5, t);
  if (k > 0) {
    const th = (t - 37.6) * 0.75 + i * TAU / 3 + 0.6;
    const cx = 600 + 175 * Math.cos(th), cy = 690 + 36 * Math.sin(th);
    x = lerp(x, cx, k); y = lerp(y, cy, k); a = Math.max(a, k); look = lerp(look, -Math.sin(th), k);
    return { x, y, a, look, s: lerp(1, 0.85 + 0.15 * Math.sin(th) * 0.5 + 0.08, k), seed: i * 2.1, front: Math.sin(th) > 0 && k > 0.5 };
  }
  return { x, y, a, look, s: 1, seed: i * 2.1, front: false };
}

function frogState(t) {
  const st = { s: 0.9, y: 905, walk: 0, phase: 0, bob: 0, lookX: 0.3, lookY: 0, blink: false };
  if (t < 6) st.x = -200;
  else if (t < 16) { const u = (t - 6) / 10; st.x = lerp(-150, 300, u); st.walk = smooth(6, 6.6, t) * (1 - smooth(15.3, 16, t)); st.phase = (t - 6) / 1.5; st.bob = -6 * Math.abs(Math.sin(st.phase * TAU)) * st.walk; st.lookX = 1; }
  else st.x = 300;
  if (t >= 16 && t < 24) { st.lookX = 1; st.bob = -2 * Math.sin(t * 2.5); }
  if (t >= 24 && t < 32.5) { st.lookX = 1; st.lookY = 0.3; st.shiver = smooth(25, 25.6, t) * (1 - smooth(31, 32, t)); st.pupil = 4.5; st.mouthOpen = smooth(25, 25.5, t) * (1 - smooth(27, 28, t)) * 0.8; }
  if (t >= 32.5 && t < 37.6) { st.lookUp = smooth(32.5, 33.2, t) * (1 - smooth(36.4, 37.4, t)); st.lookX = 0.5; st.pupil = 5; st.mouthOpen = smooth(33.2, 33.8, t) * (1 - smooth(36.5, 37.5, t)); }
  // hop back from the foot
  if (t >= 34.4) { const u = clamp((t - 34.4) / 0.6, 0, 1); st.x = lerp(300, 245, easeIO(u)); st.jump = Math.sin(Math.PI * u) * 55; st.armsUp = Math.sin(Math.PI * u); }
  if (t >= 35) st.x = 245;
  if (t >= 37.6 && t < 39) { st.lookX = 1; st.lookY = -0.4; }
  if (t >= 39) { st.dance = smooth(39, 39.6, t); st.bob = -6 * Math.abs(Math.sin(t * 4.2)) * st.dance; st.lookX = 1; st.lookY = -0.2; st.mouthOpen = 0; st.armsUp = Math.max(0, 1 - (t - 39) / 0.6) * 0.9; }
  const blinkT = [3, 9.3, 14.1, 19.6, 22.2, 28.4, 38.5, 43.2, 46.9];
  for (const b of blinkT) if (t > b && t < b + 0.14) st.blink = true;
  return st;
}

function knightState(t) {
  const k = { s: 1.0, y: 905, x: 1300, gallop: 0, legPh: 0, bounce: 0, gap: 16, clap: 0, tremble: 0 };
  if (t < 16) return null;
  const d = clapAmt(t);
  const clapping = (t >= 16 && t < 23.2) || (t >= 29.5 && t < 31.8) || (t >= 38.9 && t < 48);
  k.gap = clapping ? Math.min(18, d * 90) : 16; k.clap = clapping ? Math.max(0, 1 - d * 14) : 0;
  if (t < 23) { const u = (t - 16) / 7; k.x = lerp(1180, 880, 1 - (1 - u) * (1 - u) * 0.15 - (1 - u) * 0.85 * (1 - u * 0) * 0); k.x = lerp(1180, 880, u); k.gallop = 1; k.legPh = (t - 16) / 0.75; k.bounce = Math.abs(Math.sin((t - 16) / 0.375 * Math.PI)) * 10; }
  else if (t < 29.5) { k.x = 880; k.tremble = smooth(25, 25.5, t); }
  else if (t < 31.8) { const u = (t - 29.5) / 2.3; k.x = lerp(880, 1000, easeIO(u)); k.gallop = 1.1; k.legPh = (t - 29.5) / 0.375; k.bounce = Math.abs(Math.sin((t - 29.5) / 0.1875 * Math.PI)) * 8; }
  else if (t < 38) { k.x = 1000; k.tremble = 0.6 * (1 - smooth(37, 38, t)); }
  else if (t < 40) { const u = (t - 38) / 2; k.x = lerp(1000, 930, easeIO(u)); k.gallop = Math.sin(Math.PI * u) * 0.6; k.legPh = (t - 38) / 0.75; }
  else { k.x = 930; k.bounce = Math.abs(Math.sin((t - 39) / 0.75 * Math.PI)) * 5; }
  return k;
}

function rabbitState(t) {
  if (t < 23.8) return null;
  const r = { s: 1.0, x: 770, y: 795, hop: 0, glow: 0, twitch: 1, behind: true, fang: 0, friendly: 0 };
  r.y = lerp(840, 795, smooth(23.8, 24.8, t)); // peeks up behind the gravestone
  r.glow = smooth(RABBIT_GLOW, RABBIT_GLOW + 0.4, t);
  r.fang = smooth(25.3, 25.8, t) * (1 - smooth(37.6, 39, t));
  if (t >= 26) {
    r.behind = false;
    // hops: 26..28.6 from behind the stone (770,795) to the foreground (760,905)
    const hops = [[26.0, 770, 805, 740, 860], [26.9, 740, 860, 745, 905], [27.8, 745, 905, 775, 905], [31.0, 775, 905, 812, 905], [31.8, 812, 905, 848, 905], [40.0, 848, 905, 818, 905], [41.5, 818, 905, 848, 905], [43.0, 848, 905, 818, 905], [44.5, 818, 905, 848, 905], [46.0, 848, 905, 818, 905]];
    r.x = 770; r.y = 805;
    for (const [t0, ax, ay, bx, by] of hops) {
      if (t >= t0) { const u = clamp((t - t0) / 0.6, 0, 1); r.x = lerp(ax, bx, u); r.y = lerp(ay, by, u); r.hop = Math.sin(Math.PI * u) * 38; }
    }
    if (t >= 46.6) r.hop = 0;
  }
  r.friendly = smooth(38.5, 40, t);
  r.flip = t > 40 && ((t >= 40 && t < 41.5) || (t >= 43 && t < 44.5) || (t >= 46)) ? -1 : 1;
  return r;
}

// ------------------------------------------------------------- frame
const BG = buildBG();
const FB = new Float32Array(W * H * 3);
const VIG = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = (x - W / 2) / (W / 2), dy = (y - H / 2) / (H / 2); VIG[y * W + x] = 1 - 0.28 * Math.pow(Math.min(1, (dx * dx + dy * dy) / 2), 1.2) * 1.6; }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function renderFrame(t, out) {
  FB.set(BG); setBuf(FB);
  for (const s of TWINKLE) glow(s.x, s.y, 7, [0.9, 0.9, 1], 0.6 * Math.max(0, Math.sin(t * s.f + s.ph)));
  // bats across the moon early on
  for (const [t0, y0, sp, sc] of [[0.3, 190, 210, 0.9], [1.6, 250, 260, 0.7], [2.4, 150, 190, 0.6], [44.5, 120, 230, 0.55]]) {
    const u = t - t0; if (u < 0 || u > 7) continue; const bx = 560 + u * sp - 300, by = y0 + Math.sin(u * 3) * 25 - u * 10; drawBat(bx, by, t + t0, sc);
  }
  // sleigh across the moon
  if (t > 40 && t < 47) { const u = (t - 40) / 6.5; drawSleigh(lerp(-180, 1260, u), 290 - 120 * Math.sin(u * Math.PI * 0.9) - u * 30, t); }
  // chimney smoke
  for (let i = 0; i < 9; i++) {
    const a = ((t / 4.5 + i / 9) % 1);
    const sx = 467 + a * 50 + Math.sin(t * 0.8 + i) * 10 * a, sy = 370 - a * 200;
    fill(circle(sx, sy, 8 + a * 26), [0.55, 0.55, 0.70], 0.22 * (1 - a) * smooth(0, 0.1, a), 10 + a * 14);
  }
  // flickering windows
  for (const [cx, cy, ph] of [[327, 521, 0], [456, 518, 2]]) glow(cx, cy, 70, [1.0, 0.7, 0.3], 0.13 + 0.06 * Math.sin(t * 6.3 + ph) * Math.sin(t * 2.1 + ph));
  // ghosts behind
  const gh = [0, 1, 2].map((i) => ghostPos(i, t));
  for (const g of gh) if (!g.front) drawGhost(g, t);
  // drifting fog
  for (let i = 0; i < 6; i++) {
    const fx = ((i * 230 + t * (12 + i * 3)) % 1500) - 200, fy = 735 + (i % 3) * 22;
    fill(ellipse(fx, fy, 200, 26), [0.70, 0.75, 0.92], 0.10, 30);
  }
  const rb = rabbitState(t);
  if (rb && rb.behind) drawRabbit(rb, t);
  drawGrave(770, 800, 23, 66, -0.06);
  // foot timing
  let footY = -100;
  if (t > 33.4 && t < FOOT_GONE + 0.2) {
    if (t < STOMP) { const u = clamp((t - 33.4) / (STOMP - 33.4), 0, 1); footY = lerp(-60, 905, u * u * u); }
    else if (t < FOOT_LIFT) footY = 905 - 6 * Math.sin((t - STOMP) * 30) * Math.exp(-(t - STOMP) * 8);
    else { const u = clamp((t - FOOT_LIFT) / (FOOT_GONE - FOOT_LIFT), 0, 1); footY = lerp(905, -120, easeIO(u)); }
  }
  if (t > 32.0 && t < FOOT_GONE) {
    const sh = t < STOMP ? smooth(32.0, STOMP, t) : 1 - smooth(FOOT_LIFT, FOOT_GONE, t);
    fill(ellipse(620, 905, 190 * (0.4 + 0.6 * sh), 24 * (0.4 + 0.6 * sh)), [0.10, 0.12, 0.28], 0.6 * sh, 18);
  }
  if (t >= FOOT_LIFT) {
    // the tree springs up out of the stomped snow while the foot rises
    const g = clamp((t - FOOT_LIFT - 0.15) / 1.1, 0, 1);
    const sc = g <= 0 ? 0 : 1 + Math.sin(g * Math.PI * 2.5) * Math.exp(-g * 3.2) * 0.3 - (1 - g) ** 3;
    if (sc > 0.03) drawTree({ x: 600, y: 905, sc, lit: clamp((t - TREE_LIT) / (STAR - TREE_LIT), 0, 1), star: smooth(STAR, STAR + 0.25, t) }, t);
  }
  for (const g of gh) if (g.front) drawGhost(g, t);
  const kn = knightState(t); if (kn) drawKnight(kn, t);
  if (rb && !rb.behind) drawRabbit(rb, t);
  const fr = frogState(t); if (fr.x > -190) drawFrog(fr, t);
  if (footY > -50) drawFoot({ x: 620, sy: footY, s: 1.08 });
  // snow puff
  if (t >= STOMP && t < STOMP + 2.2) {
    const u = t - STOMP;
    for (const p of PUFF) {
      const d = p.sp * (1 - Math.exp(-u * 3)) / 3 * 1.6;
      const px = 620 + Math.cos(p.ang) * d * (p.ang < 1.5 * Math.PI ? 1.3 : 1.3), py = 905 + Math.sin(p.ang) * d * 0.35 - p.up * 60 * u + 20 * u * u;
      fill(circle(px, py, p.r * (1 + u)), SNOW, 0.75 * Math.max(0, 1 - u / 2.2), 3 + u * 6);
    }
  }
  // falling snow
  for (const f of SNOWF) {
    const y = ((f.y + f.v * t) % (H + 20)) - 10, x = ((f.x + Math.sin(t * 0.7 + f.ph) * 18 + t * 8) % (W + 20) + W + 20) % (W + 20) - 10;
    fill(circle(x, y, f.r), [0.95, 0.97, 1.0], f.a, 1.2);
  }
  // output: shake, vignette, fade, dither
  let shx = 0, shy = 0;
  if (t >= STOMP && t < STOMP + 0.8) { const e = Math.exp(-(t - STOMP) * 5) * 16; shx = Math.round(Math.sin(t * 91) * e * 0.5); shy = Math.round(Math.sin(t * 73) * e); }
  const bright = lerp(0.15, 1, smooth(0, 1.4, t)) * lerp(1, 0.3, smooth(48.4, 50, t)) * (t >= STOMP && t < STOMP + 0.15 ? 1.25 : 1);
  let o = 0;
  for (let y = 0; y < H; y++) {
    const sy = clamp(y + shy, 0, H - 1);
    for (let x = 0; x < W; x++) {
      const sx = clamp(x + shx, 0, W - 1), i = (sy * W + sx) * 3, v = VIG[y * W + x] * bright * 255, d = BAYER[(x & 3) + ((y & 3) << 2)] / 16 - 0.47;
      let r = FB[i] * v + d, g = FB[i + 1] * v + d, b = FB[i + 2] * v + d;
      out[o++] = r < 0 ? 0 : r > 255 ? 255 : r; out[o++] = g < 0 ? 0 : g > 255 ? 255 : g; out[o++] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
  }
}

// ------------------------------------------------------------- main
const args = process.argv.slice(2);
const frame = new Uint8Array(W * H * 3);
if (args[0] === '--still') {
  const dir = args[2] || '.';
  for (const ts of args[1].split(',')) {
    const t = +ts; renderFrame(t, frame);
    fs.writeFileSync(`${dir}/still_${ts}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(frame.buffer)]));
  }
} else {
  const N = Math.round(DUR * FPS);
  const t0 = Date.now();
  for (let n = 0; n < N; n++) {
    renderFrame(n / FPS, frame);
    const b = Buffer.from(frame);
    if (!process.stdout.write(b)) await new Promise((r) => process.stdout.once('drain', r));
    if (n % 120 === 0) process.stderr.write(`frame ${n}/${N} ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
  }
}
