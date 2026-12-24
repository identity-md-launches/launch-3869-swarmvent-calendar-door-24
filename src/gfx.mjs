// Tiny dependency-free anti-aliased rasterizer built on signed distance functions.
export const W = 1080, H = 1080;
let buf = null;
export function setBuf(b) { buf = b; }
export function getBuf() { return buf; }

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- fill a shape {x0,y0,x1,y1,f} with colour (array or fn(x,y)) ----
export function fill(sh, col, alpha = 1, soft = 1) {
  if (alpha <= 0.002 || !sh) return;
  const pad = soft + 1;
  const x0 = Math.max(0, Math.floor(sh.x0 - pad)), y0 = Math.max(0, Math.floor(sh.y0 - pad));
  const x1 = Math.min(W, Math.ceil(sh.x1 + pad)), y1 = Math.min(H, Math.ceil(sh.y1 + pad));
  if (x0 >= x1 || y0 >= y1) return;
  const f = sh.f, cf = typeof col === 'function', inv = 1 / soft;
  let r = 0, g = 0, b = 0;
  if (!cf) { r = col[0]; g = col[1]; b = col[2]; }
  for (let y = y0; y < y1; y++) {
    const py = y + 0.5; let i = (y * W + x0) * 3;
    for (let x = x0; x < x1; x++, i += 3) {
      const px = x + 0.5;
      const d = f(px, py);
      let c = 0.5 - d * inv; if (c <= 0) continue; if (c > 1) c = 1;
      const a = c * alpha;
      if (cf) { const cc = col(px, py); r = cc[0]; g = cc[1]; b = cc[2]; }
      buf[i] += (r - buf[i]) * a; buf[i + 1] += (g - buf[i + 1]) * a; buf[i + 2] += (b - buf[i + 2]) * a;
    }
  }
}
// outlined fill: dark rim of width w, then body
export function fillO(sh, col, out, w = 2.5, alpha = 1) { fill(offset(sh, w), out, alpha); fill(sh, col, alpha); }

// additive radial glow
export function glow(cx, cy, r, col, k) {
  if (k <= 0.001) return;
  const x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(W, Math.ceil(cx + r)), y1 = Math.min(H, Math.ceil(cy + r));
  const ir2 = 1 / (r * r);
  for (let y = y0; y < y1; y++) {
    const dy = y + 0.5 - cy; let i = (y * W + x0) * 3;
    for (let x = x0; x < x1; x++, i += 3) {
      const dx = x + 0.5 - cx; const t2 = (dx * dx + dy * dy) * ir2; if (t2 >= 1) continue;
      const t = 1 - Math.sqrt(t2); const f = t * t * k;
      buf[i] += col[0] * f; buf[i + 1] += col[1] * f; buf[i + 2] += col[2] * f;
    }
  }
}

// fill everything below a height function h(x) between x0..x1
export function fillBelow(h, col, x0 = 0, x1 = W) {
  const cf = typeof col === 'function';
  for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1); x++) {
    const hy = h(x + 0.5);
    for (let y = Math.max(0, Math.floor(hy - 1)); y < H; y++) {
      let c = y + 0.5 - hy + 0.5; if (c <= 0) continue; if (c > 1) c = 1;
      const cc = cf ? col(x + 0.5, y + 0.5) : col; const i = (y * W + x) * 3;
      buf[i] += (cc[0] - buf[i]) * c; buf[i + 1] += (cc[1] - buf[i + 1]) * c; buf[i + 2] += (cc[2] - buf[i + 2]) * c;
    }
  }
}

// ---- shapes ----
export function circle(cx, cy, r) {
  return { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r, f: (x, y) => { const dx = x - cx, dy = y - cy; return Math.sqrt(dx * dx + dy * dy) - r; } };
}
export function ellipse(cx, cy, rx, ry, rot = 0) {
  const R = Math.max(rx, ry), c = Math.cos(rot), s = Math.sin(rot), irx = 1 / rx, iry = 1 / ry;
  return {
    x0: cx - R, y0: cy - R, x1: cx + R, y1: cy + R, f: (x, y) => {
      const dx = x - cx, dy = y - cy; const u = dx * c + dy * s, v = -dx * s + dy * c;
      const k0 = Math.sqrt(u * u * irx * irx + v * v * iry * iry);
      if (k0 < 1e-6) return -Math.min(rx, ry);
      const k1 = Math.sqrt(u * u * irx * irx * irx * irx + v * v * iry * iry * iry * iry);
      return k0 * (k0 - 1) / k1;
    }
  };
}
export function capsule(ax, ay, bx, by, r) {
  const bax = bx - ax, bay = by - ay, l2 = bax * bax + bay * bay || 1e-9;
  return {
    x0: Math.min(ax, bx) - r, y0: Math.min(ay, by) - r, x1: Math.max(ax, bx) + r, y1: Math.max(ay, by) + r, f: (x, y) => {
      const pax = x - ax, pay = y - ay; let h = (pax * bax + pay * bay) / l2; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = pax - bax * h, dy = pay - bay * h; return Math.sqrt(dx * dx + dy * dy) - r;
    }
  };
}
export function rbox(cx, cy, hw, hh, r = 0, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot), R = Math.sqrt(hw * hw + hh * hh);
  return {
    x0: cx - R, y0: cy - R, x1: cx + R, y1: cy + R, f: (x, y) => {
      const dx = x - cx, dy = y - cy; const u = dx * c + dy * s, v = -dx * s + dy * c;
      const qx = Math.abs(u) - hw + r, qy = Math.abs(v) - hh + r;
      const mx = qx > 0 ? qx : 0, my = qy > 0 ? qy : 0;
      return Math.sqrt(mx * mx + my * my) + Math.min(Math.max(qx, qy), 0) - r;
    }
  };
}
export function poly(P) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
  const n = P.length / 2;
  return {
    x0, y0, x1, y1, f: (px, py) => {
      let d = (px - P[0]) ** 2 + (py - P[1]) ** 2, s = 1;
      for (let i = 0, j = n - 1; i < n; j = i, i++) {
        const vix = P[2 * i], viy = P[2 * i + 1], vjx = P[2 * j], vjy = P[2 * j + 1];
        const ex = vjx - vix, ey = vjy - viy, wx = px - vix, wy = py - viy;
        let h = (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h;
        const bx = wx - ex * h, by = wy - ey * h, dd = bx * bx + by * by; if (dd < d) d = dd;
        const c1 = py >= viy, c2 = py < vjy, c3 = ex * wy > ey * wx;
        if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * Math.sqrt(d);
    }
  };
}
export function halfDisc(cx, cy, r, nx, ny) {
  return { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r, f: (x, y) => { const dx = x - cx, dy = y - cy; return Math.max(Math.sqrt(dx * dx + dy * dy) - r, dx * nx + dy * ny); } };
}
export function offset(sh, k) { return { x0: sh.x0 - k, y0: sh.y0 - k, x1: sh.x1 + k, y1: sh.y1 + k, f: (x, y) => sh.f(x, y) - k }; }
export function union(a, b) { return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), f: (x, y) => Math.min(a.f(x, y), b.f(x, y)) }; }
export function rotated(sh, cx, cy, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const R = Math.max(Math.hypot(sh.x0 - cx, sh.y0 - cy), Math.hypot(sh.x1 - cx, sh.y1 - cy), Math.hypot(sh.x0 - cx, sh.y1 - cy), Math.hypot(sh.x1 - cx, sh.y0 - cy));
  return { x0: cx - R, y0: cy - R, x1: cx + R, y1: cy + R, f: (x, y) => { const dx = x - cx, dy = y - cy; return sh.f(cx + dx * c + dy * s, cy - dx * s + dy * c); } };
}
// polyline of capsules
export function stroke(pts, r, col, alpha = 1) {
  for (let i = 0; i + 3 < pts.length; i += 2) fill(capsule(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], r), col, alpha);
}
