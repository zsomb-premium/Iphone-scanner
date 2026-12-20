/*
 * Dokumentum (papírlap) felismerés fotón.
 *
 * Elv:
 *  1. Kontrasztnyújtás (gyenge fényhez), enyhe simítás.
 *  2. Jelöltek előállítása háromféle, egymástól független módon:
 *     - régió alapú: világos folt -> konvex burok -> befoglaló négyszög (forgatásra érzéketlen),
 *     - vonal alapú: élek -> Hough vonalak -> négy vonalból négyszög (árnyékra, mintára kevésbé érzékeny),
 *     - élkontúr alapú: vékonyított élkép -> az élek által bezárt terület -> négyszög.
 *     Automatikusan csak akkor vágunk, ha legalább két módszer ugyanazt a négyszöget adja.
 *  3. Minden jelöltet UGYANAZ a pontozás értékel: a négy oldal mentén mérjük, hogy tényleg
 *     van-e éles világos->sötét átmenet (papír -> asztal), nem lóg-e papírszerű rész a kereten kívül,
 *     és a geometria (szögek, méret) hihető-e.
 *  4. A legjobbakat élenként finomítjuk (egyenes illesztés), majd képpont alatti pontossággal
 *     (a telefonon a nagy felbontású képen is) újraillesztjük az éleket; a sarkokat a vonalak
 *     metszéséből számoljuk (így a takart sarok sem csonkul), és kapnak egy kis biztonsági ráhagyást.
 *     Világos asztalon külön, szigorú próba dönt (egyenletes környezet, minden oldalon éles él).
 *  5. Megbízhatósági szint: 'high' (nyugodtan vágható), 'low' (javaslat, kézi javítással),
 *     'none' (nem talált lapot).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DocDetect = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const WORK_MAX = 640;
const MIN_AREA = 0.035;   // a lap legalább ekkora része legyen a képnek (kártya, blokk is)
const SHADE_SAT = 0.07;   // ennyivel lehet telítettebb az árnyékos papír, mint a világos
const SHADE_MIN = 0.42;   // az árnyékos papír legalább ennyire világos a papír fehérjéhez képest
const HIGH = { score: 0.82, supMin: 0.75 };   // ennél jobb eredményt vágunk automatikusan
const AGREE_TOL = 0.03;     // két módszer találata ennyire (az átló törtrésze) eshet egymás mellé
const AGREE_SCORE = 0.55;
let REQUIRE_AGREE = true;
const LOW = { score: 0.30 };                  // ez alatt nincs értelmes javaslat

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ======================================================================= */
/* Képelőkészítés                                                          */
/* ======================================================================= */
function gaussKernel(sigma) {
  const r = Math.max(1, Math.ceil(sigma * 2.5));
  const k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; s += v; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  return k;
}

function blur(src, w, h, sigma) {
  const k = gaussKernel(sigma), r = (k.length - 1) >> 1;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += src[row + clamp(x + j, 0, w - 1)] * k[j + r];
      tmp[row + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += tmp[clamp(y + j, 0, h - 1) * w + x] * k[j + r];
      out[y * w + x] = acc;
    }
  }
  return out;
}

function prepare(img) {
  const { data, width: w, height: h } = img;
  const n = w * h;
  let R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  const hist = new Float64Array(256);
  for (let i = 0; i < n; i++) {
    const r = data[4 * i], g = data[4 * i + 1], b = data[4 * i + 2];
    R[i] = r; G[i] = g; B[i] = b;
    hist[(0.299 * r + 0.587 * g + 0.114 * b) | 0]++;
  }
  // kontrasztnyújtás az 1. és 99. percentilis között (gyenge fényben is használható tartomány)
  let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.01) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= n * 0.01) { hi = i; break; } }
  if (hi - lo < 40) { const mid = (hi + lo) / 2; lo = mid - 20; hi = mid + 20; }
  const scale = Math.min(255 / (hi - lo), 6);
  for (let i = 0; i < n; i++) {
    R[i] = clamp((R[i] - lo) * scale, 0, 255);
    G[i] = clamp((G[i] - lo) * scale, 0, 255);
    B[i] = clamp((B[i] - lo) * scale, 0, 255);
  }
  R = blur(R, w, h, 1.1); G = blur(G, w, h, 1.1); B = blur(B, w, h, 1.1);
  const L = new Float32Array(n), M = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    L[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    M[i] = Math.min(R[i], G[i], B[i]);
  }
  return { w, h, R, G, B, L, M, chans: [L, R, G, B] };
}

/* Telítettség egy ponton (a papír és az árnyékolt papír közel semleges, a fa / szőnyeg / textil nem) */
function satAt(P, x, y) {
  const r = samp(P.R, P.w, P.h, x, y), g = samp(P.G, P.w, P.h, x, y), b = samp(P.B, P.w, P.h, x, y);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return (mx - mn) / Math.max(mx, 30);
}

/* Bilineáris mintavétel */
function samp(a, w, h, x, y) {
  if (x < 0) x = 0; else if (x > w - 1.001) x = w - 1.001;
  if (y < 0) y = 0; else if (y > h - 1.001) y = h - 1.001;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
  const i = y0 * w + x0;
  return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy;
}

/* Él-kontraszt egy ponton át: (belső átlag - külső átlag), a legjobb csatornán.
 * (nx,ny) a kifelé mutató egységnormális, k az eltolás a normális mentén. */
function contrastAt(P, px, py, nx, ny, k, d0, step) {
  const { w, h, chans } = P;
  if (d0 === undefined) { d0 = 1.5; step = 1.5; }
  let best = -1e9;
  for (let c = 0; c < chans.length; c++) {
    const a = chans[c];
    let inn = 0, out = 0;
    for (let i = 0, d = d0; i < 3; i++, d += step) {
      inn += samp(a, w, h, px + nx * (k - d), py + ny * (k - d));
      out += samp(a, w, h, px + nx * (k + d), py + ny * (k + d));
    }
    const v = (inn - out) / 3;
    if (v > best) best = v;
  }
  return best;
}

const inFrame = (P, x, y) => x >= 0 && y >= 0 && x <= P.w - 1 && y <= P.h - 1;

/* ======================================================================= */
/* Geometria                                                               */
/* ======================================================================= */
function polyArea(q) {
  let s = 0;
  for (let i = 0; i < q.length; i++) { const p = q[i], r = q[(i + 1) % q.length]; s += p[0] * r[1] - r[0] * p[1]; }
  return s / 2;      // y lefelé: pozitív = óramutató járása szerint
}

function cross(ax, ay, bx, by) { return ax * by - ay * bx; }

function lineIntersect(p, d, q, e) {   // p + t d  és  q + s e
  const den = cross(d[0], d[1], e[0], e[1]);
  if (Math.abs(den) < 1e-9) return null;
  const t = cross(q[0] - p[0], q[1] - p[1], e[0], e[1]) / den;
  return [p[0] + d[0] * t, p[1] + d[1] * t];
}

function ensureClockwise(q) { return polyArea(q) < 0 ? q.slice().reverse() : q; }

function convexHull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const crs = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const p of pts) { while (lower.length >= 2 && crs(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (upper.length >= 2 && crs(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  upper.pop(); lower.pop();
  return ensureClockwise(lower.concat(upper));
}

/* A konvex burokból élek elhagyásával négyszög: mindig a legkisebb területnövekedést okozó
 * élt vesszük ki (a két szomszédos él meghosszabbított metszéspontja lesz az új csúcs). */
function enclosingQuad(hull) {
  let poly = hull.map((p) => p.slice());
  while (poly.length > 4) {
    const n = poly.length;
    let best = -1, bestArea = Infinity, bestPt = null;
    for (let i = 0; i < n; i++) {
      const a = poly[(i - 1 + n) % n], b = poly[i], c = poly[(i + 1) % n], d = poly[(i + 2) % n];
      const abx = b[0] - a[0], aby = b[1] - a[1], cdx = d[0] - c[0], cdy = d[1] - c[1];
      const den = cross(abx, aby, cdx, cdy);
      if (Math.abs(den) < 1e-9) continue;
      const t = cross(c[0] - a[0], c[1] - a[1], cdx, cdy) / den;
      const s = cross(c[0] - a[0], c[1] - a[1], abx, aby) / den;
      if (!(t > 1 && s < 0)) continue;
      const X = [a[0] + abx * t, a[1] + aby * t];
      const area = Math.abs(cross(X[0] - b[0], X[1] - b[1], c[0] - b[0], c[1] - b[1])) / 2;
      if (area < bestArea) { bestArea = area; best = i; bestPt = X; }
    }
    if (best < 0) return null;
    const rot = poly.slice(best).concat(poly.slice(0, best));
    poly = [bestPt].concat(rot.slice(2));
  }
  return poly.length === 4 ? ensureClockwise(poly) : null;
}

/* Legkisebb területű befoglaló (forgatott) téglalap */
function minAreaRect(hull) {
  let best = null;
  const n = hull.length;
  for (let i = 0; i < n; i++) {
    const a = hull[i], b = hull[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const ux = dx / len, uy = dy / len, vx = -uy, vy = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of hull) {
      const u = p[0] * ux + p[1] * uy, v = p[0] * vx + p[1] * vy;
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) {
      best = { area, rect: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => [u * ux + v * vx, u * uy + v * vy]) };
    }
  }
  return best ? ensureClockwise(best.rect) : null;
}

/* ======================================================================= */
/* Jelöltek: régió alapú                                                   */
/* ======================================================================= */
function otsu(arr) {
  const hist = new Float64Array(256);
  for (let i = 0; i < arr.length; i++) hist[clamp(arr[i] | 0, 0, 255)]++;
  const total = arr.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i];
  let wB = 0, sumB = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; t = i; }
  }
  return t;
}

/* Nyitás (erózió + dilatáció) négyzetes maggal: elvágja a vékony hidakat a papír és a háttér között */
function openMask(mask, w, h, r) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  const pass = (src, dst, horizontal, erode) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = erode ? 1 : 0;
        for (let j = -r; j <= r; j++) {
          const xx = horizontal ? clamp(x + j, 0, w - 1) : x;
          const yy = horizontal ? y : clamp(y + j, 0, h - 1);
          const s = src[yy * w + xx];
          if (erode) { if (!s) { v = 0; break; } } else if (s) { v = 1; break; }
        }
        dst[y * w + x] = v;
      }
    }
  };
  pass(mask, tmp, true, true); pass(tmp, out, false, true);
  pass(out, tmp, true, false); pass(tmp, out, false, false);
  return out;
}

function components(mask, w, h, minArea, maxN) {
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const comps = [];
  let id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || label[s]) continue;
    id++;
    let sp = 0, area = 0;
    stack[sp++] = s; label[s] = id;
    while (sp) {
      const p = stack[--sp];
      area++;
      const x = p % w;
      if (x > 0 && mask[p - 1] && !label[p - 1]) { label[p - 1] = id; stack[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && !label[p + 1]) { label[p + 1] = id; stack[sp++] = p + 1; }
      if (p >= w && mask[p - w] && !label[p - w]) { label[p - w] = id; stack[sp++] = p - w; }
      if (p < w * (h - 1) && mask[p + w] && !label[p + w]) { label[p + w] = id; stack[sp++] = p + w; }
    }
    if (area >= minArea) comps.push({ id, area });
  }
  comps.sort((a, b) => b.area - a.area);
  return { label, comps: comps.slice(0, maxN) };
}

function boundaryPoints(label, id, w, h) {
  const pts = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (label[p] !== id) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
          label[p - 1] !== id || label[p + 1] !== id || label[p - w] !== id || label[p + w] !== id) {
        pts.push([x, y]);
      }
    }
  }
  return pts;
}

function regionCandidates(P, out) {
  const { w, h } = P;
  const seen = [];
  const add = (q, src) => {
    if (!q) return;
    for (const s of seen) {
      let same = true;
      for (let i = 0; i < 4 && same; i++) if (Math.hypot(s[i][0] - q[i][0], s[i][1] - q[i][1]) > 2.5) same = false;
      if (same) return;
    }
    seen.push(q);
    out.push({ q, src });
  };
  for (const [name, arr] of [['L', P.L], ['M', P.M]]) {
    const t0 = otsu(arr);
    const upper = [];
    for (let i = 0; i < arr.length; i++) if (arr[i] > t0) upper.push(arr[i]);
    const t1 = upper.length > 500 ? otsu(Float32Array.from(upper)) : t0;
    const thresholds = [t0 * 0.8, t0, t0 * 1.2];
    if (t1 > t0 + 8) thresholds.push(t1, (t0 + t1) / 2);
    for (const tRaw of thresholds) {
      const t = clamp(tRaw, 20, 245);
      const mask = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) mask[i] = arr[i] > t ? 1 : 0;
      const opened = openMask(mask, w, h, 2);
      const { label, comps } = components(opened, w, h, w * h * MIN_AREA * 0.8, 3);
      for (const c of comps) {
        if (c.area > w * h * 0.985) continue;
        const hull = convexHull(boundaryPoints(label, c.id, w, h));
        if (hull.length < 4) continue;
        add(enclosingQuad(hull), 'region-' + name);
        add(minAreaRect(hull), 'rect-' + name);
      }
    }
  }
}

/* ======================================================================= */
/* Jelöltek: vonal alapú (Hough)                                           */
/* ======================================================================= */
/* ------------------------------------------------------------------ */
/* 3. módszer: élkép (Canny-szerű) által bezárt területek             */
/* ------------------------------------------------------------------ */
function edgeMap(P, hi) {
  const { w, h } = P;
  const { mag, gx, gy } = P.grad;
  const lo = hi * 0.45;
  // élvékonyítás (nem-maximum elnyomás) a gradiens irányában
  const nms = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, m = mag[i];
      if (m < lo) continue;
      const ax = Math.abs(gx[i]), ay = Math.abs(gy[i]);
      let a, b;
      if (ay <= ax * 0.4142) { a = mag[i - 1]; b = mag[i + 1]; }
      else if (ax <= ay * 0.4142) { a = mag[i - w]; b = mag[i + w]; }
      else if ((gx[i] > 0) === (gy[i] > 0)) { a = mag[i - w - 1]; b = mag[i + w + 1]; }
      else { a = mag[i - w + 1]; b = mag[i + w - 1]; }
      if (m >= a && m >= b) nms[i] = m;
    }
  }
  // hiszterézis: az erős élekhez kapcsolódó gyenge élek is megmaradnak
  const E = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  for (let i = 0; i < w * h; i++) if (nms[i] >= hi) { E[i] = 1; stack[sp++] = i; }
  while (sp) {
    const p = stack[--sp];
    const x = p % w, y = (p / w) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const q = yy * w + xx;
      if (!E[q] && nms[q] >= lo) { E[q] = 1; stack[sp++] = q; }
    }
  }
  // kis rések bezárása (1 px-es tágítás)
  const D = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!E[y * w + x]) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) D[yy * w + xx] = 1;
    }
  }
  return D;
}

function edgeCandidates(P, out) {
  const { w, h } = P;
  const mags = [];
  const m = P.grad.mag;
  for (let i = 0; i < m.length; i += 7) mags.push(m[i]);
  mags.sort((a, b) => a - b);
  const pct = (f) => mags[Math.min(mags.length - 1, Math.floor(mags.length * f))];
  const levels = [3, 5, 8, 12, pct(0.85), pct(0.93)].filter((v) => v >= 2.5).sort((a, b) => a - b);
  const uniq = [];
  for (const v of levels) if (!uniq.length || v > uniq[uniq.length - 1] * 1.15) uniq.push(v);
  for (const hi of uniq) {
    const D = edgeMap(P, hi);
    const free = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) free[i] = D[i] ? 0 : 1;
    const { label, comps } = components(free, w, h, w * h * MIN_AREA * 0.6, 8);
    for (const c of comps) {
      if (c.area > w * h * 0.95) continue;
      // a kép szélét érintő terület a háttér (vagy a lap kilóg): kihagyjuk
      let touch = 0;
      for (let x = 0; x < w; x++) { if (label[x] === c.id) touch++; if (label[(h - 1) * w + x] === c.id) touch++; }
      for (let y = 0; y < h; y++) { if (label[y * w] === c.id) touch++; if (label[y * w + w - 1] === c.id) touch++; }
      if (touch > 4) continue;
      const hull = convexHull(boundaryPoints(label, c.id, w, h));
      if (hull.length < 4) continue;
      const q1 = enclosingQuad(hull);
      if (q1) out.push({ q: growQuad(q1, 1.5), src: 'edge' });
      const q2 = minAreaRect(hull);
      if (q2) out.push({ q: growQuad(q2, 1.5), src: 'edge-rect' });
    }
  }
}

function gradients(P) {
  const { w, h, chans } = P;
  const mag = new Float32Array(w * h), gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (const a of chans) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const sx = ((a[i - w + 1] + 2 * a[i + 1] + a[i + w + 1]) - (a[i - w - 1] + 2 * a[i - 1] + a[i + w - 1])) / 8;
        const sy = ((a[i + w - 1] + 2 * a[i + w] + a[i + w + 1]) - (a[i - w - 1] + 2 * a[i - w] + a[i - w + 1])) / 8;
        const m = Math.hypot(sx, sy);
        if (m > mag[i]) { mag[i] = m; gx[i] = sx; gy[i] = sy; }
      }
    }
  }
  return { mag, gx, gy };
}

function houghLines(P, maxLines) {
  const { w, h } = P;
  const { mag, gx, gy } = P.grad;
  // küszöb: a legerősebb 10% élpont, de legalább egy minimum
  const bins = new Float64Array(401);
  for (let i = 0; i < w * h; i++) bins[Math.min(400, (mag[i] * 4) | 0)]++;
  let acc = 0, th = 3;
  for (let b = 400; b >= 0; b--) { acc += bins[b]; if (acc >= w * h * 0.22) { th = b / 4; break; } }
  th = Math.max(th, 2.5);

  const D = Math.ceil(Math.hypot(w, h)), nRho = D + 4, off = (D >> 1) + 2;
  const NT = 360;
  const cosT = new Float32Array(NT), sinT = new Float32Array(NT);
  for (let t = 0; t < NT; t++) { cosT[t] = Math.cos(t * Math.PI / 180); sinT[t] = Math.sin(t * Math.PI / 180); }
  const hacc = new Float32Array(NT * nRho);
  const cx = w / 2, cy = h / 2;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = mag[i];
      if (m < th) continue;
      const phi = Math.round(Math.atan2(gy[i], gx[i]) * 180 / Math.PI);
      const wgt = Math.min(m, 12);   // a szöveg erős élei ne nyomják el a gyengébb papírszélt
      const px = x - cx, py = y - cy;
      for (let dt = -6; dt <= 6; dt++) {
        const t = ((phi + dt) % NT + NT) % NT;
        const rho = Math.round(px * cosT[t] + py * sinT[t]) + off;
        hacc[t * nRho + rho] += wgt;
      }
    }
  }
  // 3x3-as simítás (kicsit ívelt / ferde élekhez)
  const sm = new Float32Array(NT * nRho);
  for (let t = 0; t < NT; t++) {
    const t0 = (t + NT - 1) % NT, t1 = (t + 1) % NT;
    for (let r = 1; r < nRho - 1; r++) {
      let s = 0;
      for (const tt of [t0, t, t1]) s += hacc[tt * nRho + r - 1] + hacc[tt * nRho + r] + hacc[tt * nRho + r + 1];
      sm[t * nRho + r] = s;
    }
  }
  let maxV = 0;
  for (let i = 0; i < sm.length; i++) if (sm[i] > maxV) maxV = sm[i];
  if (maxV <= 0) return [];
  const cut = maxV * 0.10;
  const peaks = [];
  for (let t = 0; t < NT; t++) {
    for (let r = 2; r < nRho - 2; r++) {
      const v = sm[t * nRho + r];
      if (v < cut) continue;
      let isMax = true;
      for (let dt = -2; dt <= 2 && isMax; dt++) {
        const tt = (t + dt + NT) % NT;
        for (let dr = -4; dr <= 4; dr++) {
          const rr = r + dr;
          if (rr < 0 || rr >= nRho) continue;
          const o = sm[tt * nRho + rr];
          if (o > v || (o === v && (dt < 0 || (dt === 0 && dr < 0)))) { isMax = false; break; }
        }
      }
      if (isMax) peaks.push({ t, rho: r - off, v });
    }
  }
  peaks.sort((a, b) => b.v - a.v);
  const lines = [];
  for (const p of peaks) {
    let dup = false;
    for (const l of lines) {
      let dth = Math.abs(p.t - l.t); dth = Math.min(dth, 360 - dth);
      if (dth <= 6 && Math.abs(p.rho - l.rho) <= 7) { dup = true; break; }
    }
    if (!dup) lines.push(p);
    if (lines.length >= maxLines) break;
  }
  return lines.map((l) => ({ t: l.t, nx: cosT[l.t], ny: sinT[l.t], rho: l.rho, v: l.v, cx, cy }));
}

function houghCandidates(P, out) {
  const { w, h } = P;
  const lines = houghLines(P, 26);
  const n = lines.length;
  const ang = (a, b) => (((b.t - a.t) % 360) + 360) % 360;
  const seen = new Set();
  const inter = (a, b) => {
    const den = a.nx * b.ny - a.ny * b.nx;
    if (Math.abs(den) < 0.3) return null;
    return [(a.rho * b.ny - b.rho * a.ny) / den + a.cx, (a.nx * b.rho - b.nx * a.rho) / den + a.cy];
  };
  const ok = (d) => d >= 55 && d <= 125;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (j === i || !ok(ang(lines[i], lines[j]))) continue;
      for (let k = 0; k < n; k++) {
        if (k === i || k === j || !ok(ang(lines[j], lines[k]))) continue;
        const ik = ang(lines[i], lines[k]);
        if (ik < 140 || ik > 220) continue;
        for (let l = 0; l < n; l++) {
          if (l === i || l === j || l === k || !ok(ang(lines[k], lines[l])) || !ok(ang(lines[l], lines[i]))) continue;
          const key = [i, j, k, l].sort((a, b) => a - b).join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          // csúcsok: l∩i = bal-felső, i∩j = jobb-felső, j∩k = jobb-alsó, k∩l = bal-alsó
          const q = [inter(lines[l], lines[i]), inter(lines[i], lines[j]), inter(lines[j], lines[k]), inter(lines[k], lines[l])];
          if (q.some((p) => !p)) continue;
          const slack = 0.08;
          if (q.some((p) => p[0] < -w * slack || p[0] > w * (1 + slack) || p[1] < -h * slack || p[1] > h * (1 + slack))) continue;
          if (polyArea(q) < w * h * 0.08) continue;
          out.push({ q, src: 'hough' });
        }
      }
    }
  }
}

/* ======================================================================= */
/* Pontozás                                                                */
/* ======================================================================= */
/* Gyors előszűrő: kevés mintával, csak az él-támogatás (a sok Hough-jelölt kiszűrésére) */
function quickSupport(P, q) {
  let sum = 0, min = 1;
  for (let s = 0; s < 4; s++) {
    const a = q[s], b = q[(s + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1) return 0;
    const nx = dy / len, ny = -dx / len;
    let good = 0;
    for (let t = 0; t < 10; t++) {
      const f = 0.08 + 0.84 * (t / 9);
      const x = a[0] + dx * f, y = a[1] + dy * f;
      if (!inFrame(P, x + nx * 5, y + ny * 5) || !inFrame(P, x - nx * 5, y - ny * 5)) continue;
      if (contrastAt(P, x, y, nx, ny, 0) >= 14) good++;
    }
    sum += good / 10; min = Math.min(min, good / 10);
  }
  return 0.55 * min + 0.45 * sum / 4;
}

function evaluateQuad(P, q) {
  const { w, h } = P;
  const area = polyArea(q) / (w * h);
  if (!(area >= MIN_AREA)) return null;
  const info = { area };

  // szögek és oldalak
  let minAng = 180, maxAng = 0, minSide = Infinity;
  for (let i = 0; i < 4; i++) {
    const p = q[i], a = q[(i + 3) % 4], b = q[(i + 1) % 4];
    const v1 = [a[0] - p[0], a[1] - p[1]], v2 = [b[0] - p[0], b[1] - p[1]];
    const l1 = Math.hypot(v1[0], v1[1]), l2 = Math.hypot(v2[0], v2[1]);
    minSide = Math.min(minSide, l1);
    if (l1 < 1 || l2 < 1) return null;
    const ang = Math.acos(clamp((v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2), -1, 1)) * 180 / Math.PI;
    if (cross(-v1[0], -v1[1], v2[0], v2[1]) <= 0) return null;   // nem konvex / rossz irány
    minAng = Math.min(minAng, ang); maxAng = Math.max(maxAng, ang);
  }
  info.minAng = minAng; info.maxAng = maxAng;
  if (minAng < 48 || maxAng > 132 || minSide < 0.1 * Math.min(w, h)) return null;
  const angScore = clamp(Math.min((minAng - 48) / 17, (132 - maxAng) / 17), 0, 1);

  // mennyire lóg ki a képből
  let over = 0;
  for (const p of q) over = Math.max(over, -p[0], -p[1], p[0] - (w - 1), p[1] - (h - 1));
  info.over = over / Math.max(w, h);

  // él-támogatás az oldalak mentén (+ élesség: a keskeny és a széles kontraszt aránya)
  const supp = [], sharp = [];
  for (let s = 0; s < 4; s++) {
    const a = q[s], b = q[(s + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;           // kifelé mutató normális
    let good = 0, total = 0;
    const ratios = [];
    for (let t = 0; t < 40; t++) {
      const f = 0.06 + 0.88 * (t / 39);
      const x = a[0] + dx * f, y = a[1] + dy * f;
      total++;
      if (!inFrame(P, x + nx * 5, y + ny * 5) || !inFrame(P, x - nx * 5, y - ny * 5)) continue;
      const cn = contrastAt(P, x, y, nx, ny, 0);
      if (cn >= 14) {
        good++;
        if (inFrame(P, x + nx * 16, y + ny * 16) && inFrame(P, x - nx * 16, y - ny * 16)) {
          const cw = contrastAt(P, x, y, nx, ny, 0, 8, 3);
          ratios.push(clamp(cn / Math.max(cw, cn), 0, 1));
        }
      }
    }
    supp.push(good / total);
    ratios.sort((u, v) => u - v);
    sharp.push(ratios.length >= 5 ? ratios[ratios.length >> 1] : 1);
  }
  const supMin = Math.min(...supp), supMean = supp.reduce((x, y) => x + y, 0) / 4;
  info.supp = supp; info.supMin = supMin; info.supMean = supMean;
  info.sharp = sharp; info.sharpMin = Math.min(...sharp);

  // a belső terület mediánja (papír fényessége) + a világos papírrész telítettsége
  const vals = [], satVals = [];
  for (let iy = 0; iy < 18; iy++) {
    for (let ix = 0; ix < 18; ix++) {
      const u = 0.1 + 0.8 * ix / 17, v = 0.1 + 0.8 * iy / 17;
      const top = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u];
      const bot = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u];
      const sx = top[0] + (bot[0] - top[0]) * v, sy = top[1] + (bot[1] - top[1]) * v;
      const lv = samp(P.L, w, h, sx, sy);
      vals.push(lv);
      satVals.push([lv, satAt(P, sx, sy)]);
    }
  }
  vals.sort((x, y) => x - y);
  // a papír fehérje: magas percentilis (a szöveg és a sötét képblokk nem húzza le, a medián igen)
  const med = vals[Math.floor(vals.length * 0.85)];
  info.med = med;
  // a papír telítettsége: a világosabb minták mediánja
  const brightSat = satVals.filter((e) => e[0] >= med * 0.7).map((e) => e[1]).sort((x, y) => x - y);
  const paperSat = brightSat.length ? brightSat[brightSat.length >> 1] : 0.05;
  info.paperSat = paperSat;
  const satLimit = paperSat + SHADE_SAT;

  // A kereten KÍVÜL nem folytatódhat a papír (oldalanként nézzük): ha igen, a négyszög belevág a
  // lapba (szövegsor széle, belső keret, árnyékhatár). Papírszerű = a belső mediánnál legfeljebb
  // alig sötétebb.
  const ring = [];
  for (let s = 0; s < 4; s++) {
    const a = q[s], b = q[(s + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len;
    let n = 0, paper = 0;
    for (let t = 0; t < 24; t++) {
      const f = 0.08 + 0.84 * (t / 23);
      for (const d of [5, 9, 13, 18]) {
        const x = a[0] + dx * f + nx * d, y = a[1] + dy * f + ny * d;
        if (!inFrame(P, x, y)) continue;
        n++;
        const lv = samp(P.L, w, h, x, y);
        // papírszerű: ugyanolyan világos, VAGY árnyékban lévő papír (sötétebb, de ugyanúgy semleges)
        if (lv > med - 34 || (lv > med * SHADE_MIN && satAt(P, x, y) < satLimit)) paper++;
      }
    }
    ring.push(n ? paper / n : 0);
  }
  const ringMax = Math.max(...ring);
  info.ring = ring; info.ringOut = ringMax;
  let ringFactor = ringMax <= 0.18 ? 1 : clamp(1 - (ringMax - 0.18) * 2.2, 0.08, 1);

  // Világos lap világos asztalon: a környezet papírszerűnek látszik, ezért külön, szigorú próba.
  // Elfogadjuk, ha MIND a 4 oldalon kívül egyenletes, szöveg/él nélküli felület van, ami
  // mindenhol nagyjából ugyanolyan (ugyanaz az asztal), és a lap minden oldalon egyformán,
  // élesen világosabb nála. Egy lapon belüli él (szövegsor, árnyékhatár) ezen elbukik.
  if (ringFactor < 1 && supMin >= 0.85) {
    const outM = [], step = [], busy = [];
    const thr = 5;
    for (let s = 0; s < 4; s++) {
      const a = q[s], b = q[(s + 1) % 4];
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const nx = dy / len, ny = -dx / len;
      const outs = [], steps = [];
      let n = 0, edgy = 0;
      for (let t = 0; t < 30; t++) {
        const f = 0.08 + 0.84 * (t / 29);
        const bx = a[0] + dx * f, by = a[1] + dy * f;
        let o = 0, k = 0;
        for (const d of [7, 10, 14, 18, 24, 30]) {
          const x = bx + nx * d, y = by + ny * d;
          if (!inFrame(P, x, y)) continue;
          const xi = Math.round(x), yi = Math.round(y);
          n++;
          if (P.grad.mag[yi * w + xi] > thr) edgy++;
          if (d <= 14) { o += samp(P.L, w, h, x, y); k++; }
        }
        const xin = bx - nx * 4, yin = by - ny * 4;
        if (k && inFrame(P, xin, yin)) {
          outs.push(o / k);
          steps.push(samp(P.L, w, h, xin, yin) - o / k);
        }
      }
      outs.sort((u, v) => u - v); steps.sort((u, v) => u - v);
      outM.push(outs.length ? outs[outs.length >> 1] : 0);
      // a lépcső alsó negyede: az oldal nagy részén is legyen meg
      step.push(steps.length ? steps[steps.length >> 1] : 0);
      busy.push(n ? edgy / n : 1);
    }
    const rng = Math.max(...outM) - Math.min(...outM);
    info.white = { outM, step, busy, rng };
    const ok = Math.min(...step.map(Math.abs)) >= 4 && Math.max(...busy) <= 0.06 && rng <= 16 && Math.min(...sharp) >= 0.8;
    if (ok) { ringFactor = 1; info.whiteDesk = true; }
  }

  const overFactor = info.over > 0.02 ? clamp(1 - (info.over - 0.02) * 6, 0.3, 1) : 1;
  // minőség: a döntéshez (méretfüggetlen); rang: a jelöltek sorba rendezéséhez (kicsit a nagyobbat kedveli)
  info.score = (0.55 * supMin + 0.45 * supMean) * ringFactor * angScore * overFactor;
  info.rank = info.score * clamp(0.85 + area * 0.3, 0.85, 1);
  return info;
}

/* ======================================================================= */
/* Élfinomítás                                                             */
/* ======================================================================= */
function fitSide(P, a, b, R) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len, nx = uy, ny = -ux;
  let pts = [];
  for (let t = 0; t < 40; t++) {
    const f = 0.08 + 0.84 * (t / 39);
    const sx = a[0] + dx * f, sy = a[1] + dy * f;
    let bestV = -1e9, bestK = 0;
    const cs = [];
    const ks = [];
    for (let k = -R; k <= R + 1e-6; k += 0.5) { const c = contrastAt(P, sx, sy, nx, ny, k); cs.push(c); ks.push(k); if (c > bestV) { bestV = c; bestK = k; } }
    if (bestV < 7) continue;
    const i = ks.indexOf(bestK);
    let kk = bestK;
    if (i > 0 && i < cs.length - 1) {
      const den = cs[i - 1] - 2 * cs[i] + cs[i + 1];
      if (den < -1e-6) kk += clamp(0.5 * (cs[i - 1] - cs[i + 1]) / den, -0.5, 0.5) * 0.5;
    }
    pts.push([sx + nx * kk, sy + ny * kk]);
  }
  if (pts.length < 12) return null;
  let line = null;
  for (let it = 0; it < 3; it++) {
    let mx = 0, my = 0;
    for (const p of pts) { mx += p[0]; my += p[1]; }
    mx /= pts.length; my /= pts.length;
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of pts) { const X = p[0] - mx, Y = p[1] - my; sxx += X * X; sxy += X * Y; syy += Y * Y; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    let lx = Math.cos(th), ly = Math.sin(th);
    if (lx * ux + ly * uy < 0) { lx = -lx; ly = -ly; }
    line = { p: [mx, my], d: [lx, ly] };
    const res = pts.map((p) => Math.abs((p[0] - mx) * -ly + (p[1] - my) * lx));
    const sorted = res.slice().sort((x, y) => x - y);
    const lim = Math.max(1.2, 2.5 * sorted[sorted.length >> 1]);
    const keep = pts.filter((_, i) => res[i] <= lim);
    if (keep.length < 10 || keep.length === pts.length) break;
    pts = keep;
  }
  if (!line || pts.length < 10) return null;
  // ellenőrzés: nem térhet el túlzottan az eredeti oldaltól
  const cosAng = line.d[0] * ux + line.d[1] * uy;
  if (cosAng < Math.cos(9 * Math.PI / 180)) return null;
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const off = Math.abs((mid[0] - line.p[0]) * -line.d[1] + (mid[1] - line.p[1]) * line.d[0]);
  if (off > R + 2) return null;
  return line;
}

function refineQuad(P, q, rounds) {
  let cur = q.map((p) => p.slice());
  const diag = Math.hypot(P.w, P.h);
  for (let r = 0; r < rounds; r++) {
    const R = r === 0 ? Math.max(5, 0.028 * Math.min(P.w, P.h)) : Math.max(2.5, 0.01 * Math.min(P.w, P.h));
    const lines = [];
    let fitted = 0;
    for (let i = 0; i < 4; i++) {
      const a = cur[i], b = cur[(i + 1) % 4];
      const f = fitSide(P, a, b, R);
      if (f) { lines.push(f); fitted++; } else lines.push({ p: a, d: [(b[0] - a[0]), (b[1] - a[1])] });
    }
    if (fitted < 3) break;
    const next = [];
    let bad = false;
    for (let i = 0; i < 4; i++) {
      const X = lineIntersect(lines[(i + 3) % 4].p, lines[(i + 3) % 4].d, lines[i].p, lines[i].d);
      if (!X || Math.hypot(X[0] - cur[i][0], X[1] - cur[i][1]) > 0.06 * diag) { bad = true; break; }
      next.push(X);
    }
    if (bad) break;
    cur = next;
  }
  return cur;
}

/* A négyszög oldalait kifelé tolja m képponttal */
/* ------------------------------------------------------------------ */
/* Képpont alatti élillesztés: minden oldal mentén megkeressük a       */
/* legerősebb, azonos irányú átmenetet, és robusztus egyenest illesztünk */
/* ------------------------------------------------------------------ */
function makeSampler(data, w, h, stride) {
  // fényesség bilineáris mintavétellel közvetlenül az RGBA adatból
  const lum = (i) => 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return function (x, y) {
    if (x < 0) x = 0; if (y < 0) y = 0;
    if (x > w - 1.001) x = w - 1.001; if (y > h - 1.001) y = h - 1.001;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    const i = (y0 * w + x0) * stride;
    const a = lum(i), b = lum(i + stride), c = lum(i + w * stride), d = lum(i + w * stride + stride);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
}

function fitLineRobust(pts) {
  // total least squares, majd a legrosszabb 30% elhagyása és újraillesztés
  let use = pts;
  let res = null;
  for (let round = 0; round < 3; round++) {
    let mx = 0, my = 0;
    for (const p of use) { mx += p[0]; my += p[1]; }
    mx /= use.length; my /= use.length;
    let sxx = 0, syy = 0, sxy = 0;
    for (const p of use) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const d = [Math.cos(ang), Math.sin(ang)];
    res = { p: [mx, my], d };
    const dist = pts.map((p) => Math.abs((p[0] - mx) * d[1] - (p[1] - my) * d[0]));
    const sorted = dist.slice().sort((a, b) => a - b);
    const cut = Math.max(0.75, sorted[Math.floor(sorted.length * 0.7)]);
    use = pts.filter((p, i) => dist[i] <= cut);
    if (use.length < 6) break;
  }
  return res;
}

function refineEdges(getL, w, h, q, reach) {
  const lines = [];
  let total = 0, found = 0;
  for (let s = 0; s < 4; s++) {
    const a = q[s], b = q[(s + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const tx = dx / len, ty = dy / len, nx = ty, ny = -tx;   // kifelé mutató normális
    const pts = [];
    const N = 40;
    for (let k = 0; k < N; k++) {
      const f = 0.1 + 0.8 * k / (N - 1);
      const bx = a[0] + dx * f, by = a[1] + dy * f;
      total++;
      if (bx + nx * reach < 0 || by + ny * reach < 0 || bx + nx * reach > w - 1 || by + ny * reach > h - 1) continue;
      // a normális mentén: belül - kívül különbség (a papír világosabb az asztalnál, vagy fordítva)
      let bestV = 0, bestT = 0, vals = [];
      const step = 0.5, half = 1.25;
      for (let t = -reach; t <= reach + 1e-6; t += step) {
        let v = 0;
        for (let u = -1; u <= 1; u++) {   // az él mentén kicsit átlagolunk
          const px = bx + tx * u * 1.5 + nx * t, py = by + ty * u * 1.5 + ny * t;
          v += getL(px - nx * half, py - ny * half) - getL(px + nx * half, py + ny * half);
        }
        vals.push(v / 3);
      }
      // az előjelet a teljes oldal dönti el: itt még a nagyságot nézzük, előjellel együtt eltároljuk
      let bi = 0;
      for (let i = 0; i < vals.length; i++) if (Math.abs(vals[i]) > Math.abs(vals[bi])) bi = i;
      bestV = vals[bi];
      // parabolikus finomítás
      let off = 0;
      if (bi > 0 && bi < vals.length - 1) {
        const l = Math.abs(vals[bi - 1]), c = Math.abs(vals[bi]), r = Math.abs(vals[bi + 1]);
        const den = l - 2 * c + r;
        if (den < 0) off = clamp(0.5 * (l - r) / den, -0.5, 0.5);
      }
      bestT = -reach + (bi + off) * step;
      if (Math.abs(bestV) >= 6) pts.push({ x: bx + nx * bestT, y: by + ny * bestT, v: bestV, t: bestT });
    }
    if (pts.length < 12) return null;
    // a többségi előjel (belül világosabb / sötétebb) tartjuk meg
    const pos = pts.filter((p) => p.v > 0), neg = pts.filter((p) => p.v < 0);
    const keep = pos.length >= neg.length ? pos : neg;
    if (keep.length < 12) return null;
    found += keep.length;
    const ln = fitLineRobust(keep.map((p) => [p.x, p.y]));
    if (!ln) return null;
    lines.push(ln);
  }
  if (found < total * 0.55) return null;
  const out = [];
  for (let i = 0; i < 4; i++) {
    const L1 = lines[(i + 3) % 4], L2 = lines[i];
    const X = lineIntersect(L1.p, L1.d, L2.p, L2.d);
    if (!X) return null;
    out.push(X);
  }
  // biztonság: a finomítás nem mozdíthat nagyot
  const diag = Math.hypot(w, h);
  for (let i = 0; i < 4; i++) if (Math.hypot(out[i][0] - q[i][0], out[i][1] - q[i][1]) > Math.max(reach * 1.6, diag * 0.012)) return null;
  return out;
}

function growQuad(q, m) {
  const lines = [];
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    lines.push({ p: [a[0] + (dy / len) * m, a[1] - (dx / len) * m], d: [dx, dy] });
  }
  const out = [];
  for (let i = 0; i < 4; i++) {
    const X = lineIntersect(lines[(i + 3) % 4].p, lines[(i + 3) % 4].d, lines[i].p, lines[i].d);
    out.push(X || q[i]);
  }
  return out;
}

/* A sarkok sorrendje: bal-felső, jobb-felső, jobb-alsó, bal-alsó; a "felső" él a vízszinteshez
 * közelebbi, így a kimenet a lehető legkevésbé fordul el. */
function orderCorners(q) {
  const c = ensureClockwise(q);
  let best = 0, bestSlope = Infinity;
  for (let i = 0; i < 4; i++) {
    const a = c[i], b = c[(i + 1) % 4];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (dx <= 0) continue;
    const slope = Math.abs(dy / dx);
    if (slope < bestSlope) { bestSlope = slope; best = i; }
  }
  return [c[best], c[(best + 1) % 4], c[(best + 2) % 4], c[(best + 3) % 4]];
}

/* ======================================================================= */
/* Fő belépési pont                                                        */
/* ======================================================================= */
function detectImage(img, opts) {
  const P = prepare(img);
  P.grad = gradients(P);
  const cands = [];
  regionCandidates(P, cands);
  edgeCandidates(P, cands);
  const houghStart = cands.length;
  houghCandidates(P, cands);

  // a rengeteg Hough-jelölt közül csak a legjobb előszűrt pontszámúakat pontozzuk teljesen
  const region = cands.slice(0, houghStart);
  let hough = cands.slice(houghStart).map((c) => ({ c, qs: quickSupport(P, c.q) }));
  hough.sort((a, b) => b.qs - a.qs);
  hough = hough.slice(0, 60).filter((x) => x.qs > 0.2).map((x) => x.c);

  const scored = [];
  for (const c of region.concat(hough)) {
    const ev = evaluateQuad(P, c.q);
    if (ev && ev.score > 0.05) scored.push({ q: c.q, src: c.src, ev });
  }
  scored.sort((a, b) => b.ev.rank - a.ev.rank);

  // a legjobbak élfinomítása, majd újrapontozás
  const pool = [];
  for (const s of scored.slice(0, 8)) {
    pool.push({ q: s.q, src: s.src, ev: s.ev });
    const rq = refineQuad(P, s.q, 2);
    const rev = evaluateQuad(P, rq);
    if (rev) pool.push({ q: rq, src: s.src + '+refined', ev: rev });
  }
  if (!pool.length) return { quad: null, confidence: 0, level: 'none', candidates: scored.length, debug: opts && opts.debug ? { pool, scored, cands } : undefined };

  // Kiválasztás: a legjobb minőség; de ha egy másik jelölt szinte ugyanolyan jó és KÜLSŐBB (a
  // legjobbat tartalmazza), azt választjuk - így a papíron belüli élek (szövegsor, árnyékhatár)
  // nem győznek a valódi lapszél felett.
  pool.sort((a, b) => b.ev.rank - a.ev.rank);
  let best = pool[0];
  const contains = (outer, inner) => {
    const poly = outer.q;
    return inner.q.every((p) => {
      let c = false;
      for (let i = 0, j = 3; i < 4; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if (((yi > p[1]) !== (yj > p[1])) && (p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi)) c = !c;
      }
      return c;
    });
  };
  for (const cand of pool) {
    if (cand === best) continue;
    if (cand.ev.area > best.ev.area * 1.04 && cand.ev.score >= Math.max(0.62, best.ev.score * 0.85) && contains(cand, best)) best = cand;
  }

  const ev = best.ev;
  // Két, egymástól független módszer (vonalkeresés és területfoltozás) ugyanazt a négyszöget találta-e?
  const fam = (src) => (src.indexOf('hough') === 0 ? 'h' : src.indexOf('edge') === 0 ? 'e' : 'r');
  const diag = Math.hypot(P.w, P.h);
  const near = (a, b) => {
    for (let sh = 0; sh < 4; sh++) {
      let m = 0;
      for (let i = 0; i < 4; i++) m = Math.max(m, Math.hypot(a[i][0] - b[(i + sh) % 4][0], a[i][1] - b[(i + sh) % 4][1]));
      if (m <= AGREE_TOL * diag) return true;
    }
    return false;
  };
  const fams = new Set([fam(best.src)]);
  for (const c of scored.concat(pool)) {
    if (c.ev.score >= AGREE_SCORE && near(c.q, best.q)) fams.add(fam(c.src));
  }
  const agree = fams.size >= 2;
  ev.agree = agree;
  ev.families = fams.size;
  if (ev.score < LOW.score) return { quad: null, confidence: ev.score, level: 'none', info: ev, candidates: scored.length, debug: opts && opts.debug ? { pool, scored, cands } : undefined };
  const flags = [];
  if (ev.score < HIGH.score) flags.push('score');
  if (ev.supMin < HIGH.supMin) flags.push('side');
  if (ev.ringOut > 0.3 && !ev.whiteDesk) flags.push('ring');
  if (ev.over > 0.012) flags.push('frame');
  if (ev.area > 0.97) flags.push('full');
  if (REQUIRE_AGREE && !agree) flags.push('agree');
  const level = flags.length === 0 ? 'high' : 'low';

  // képpont alatti élillesztés; ha sikerül, elég kisebb ráhagyás
  let base = best.q, refined = false;
  if (img.data && img.width === P.w && img.height === P.h) {
    const fin = refineEdges(makeSampler(img.data, img.width, img.height, 4), P.w, P.h, best.q, 4);
    if (fin) {
      const fev = evaluateQuad(P, fin);
      if (fev && fev.score >= ev.score - 0.08) { base = fin; refined = true; }
    }
  }
  ev.refined = refined;
  // biztonsági ráhagyás kifelé, hogy a szöveg / sarok ne csonkuljon
  const margin = refined ? 1.2 : 1.0 + 0.004 * Math.sqrt(polyArea(best.q));
  const norm = (pts) => orderCorners(pts).map((p) => ({ x: clamp(p[0] / (P.w - 1), 0, 1), y: clamp(p[1] / (P.h - 1), 0, 1) }));
  const quad = norm(growQuad(base, margin));
  const edgeQuad = norm(base);
  const out = { quad, edgeQuad, confidence: ev.score, level, flags, info: ev, source: best.src, candidates: scored.length };
  if (opts && opts.debug) out.debug = { pool, scored, cands };
  return out;
}

/* Böngészőben: vászonból (nagy képet előbb kicsinyít) */
function detect(canvas) {
  const target = Math.min(1, WORK_MAX / Math.max(canvas.width, canvas.height));
  let cur = canvas;
  // fokozatos felezés: a böngésző gyors kicsinyítése nagy aránynál alulmintavételez
  while (cur.width * 0.5 >= canvas.width * target && cur.width * 0.5 >= 8) {
    const c = document.createElement('canvas');
    c.width = Math.max(8, Math.round(cur.width / 2)); c.height = Math.max(8, Math.round(cur.height / 2));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    x.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
  }
  const w = Math.max(8, Math.round(canvas.width * target)), h = Math.max(8, Math.round(canvas.height * target));
  const fin = document.createElement('canvas');
  fin.width = w; fin.height = h;
  const ctx = fin.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(cur, 0, 0, w, h);
  const r = detectImage(ctx.getImageData(0, 0, w, h));
  try { refineHighRes(canvas, r); } catch (e) { /* marad a kisebb felbontású eredmény */ }
  return r;
}

/* A talált éleket a nagy felbontású képen is pontosítjuk (pontosabb vágás, kisebb ráhagyás). */
const HIRES_MAX = 1800;
function refineHighRes(canvas, r) {
  if (!r || !r.edgeQuad) return;
  const s = Math.min(1, HIRES_MAX / Math.max(canvas.width, canvas.height));
  const W = Math.round(canvas.width * s), H = Math.round(canvas.height * s);
  if (Math.max(W, H) <= WORK_MAX * 1.2) return;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(canvas, 0, 0, W, H);
  const data = x.getImageData(0, 0, W, H).data;
  const ratio = Math.max(W, H) / WORK_MAX;
  const q = ensureClockwise(r.edgeQuad.map((p) => [p.x * (W - 1), p.y * (H - 1)]));
  const fin = refineEdges(makeSampler(data, W, H, 4), W, H, q, Math.max(4, Math.round(3 * ratio)));
  if (!fin) return;
  const norm = (pts) => orderCorners(pts).map((p) => ({ x: clamp(p[0] / (W - 1), 0, 1), y: clamp(p[1] / (H - 1), 0, 1) }));
  r.edgeQuad = norm(fin);
  r.quad = norm(growQuad(fin, 1.2 * ratio));
  r.hires = true;
}

// csak a teszteléshez
const _test = {
  orderCorners,
  houghLines, quickSupport,
  prepareFull(img) { const P = prepare(img); P.grad = gradients(P); return P; },
  evaluateQuad
};

return {
  detect, detectImage, HIGH, LOW, _test,
  setRequireAgree(v) { REQUIRE_AGREE = !!v; },
  // a kézi vágás élre tapadásához
  geom: { refineEdges, makeSampler, growQuad, ensureClockwise, orderCorners }
};
});
