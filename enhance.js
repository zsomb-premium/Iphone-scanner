/* Képjavító: a körbevágott fotóból szkennelt kinézetű oldal.
 *
 *  1. Megbecsüli, milyen világos és milyen színű lenne a PAPÍR minden ponton (rács, a szöveg
 *     és a vékony elemek nélkül). Ebben benne van az árnyék, a sötétebb sarok és a lámpa színe.
 *  2. Ezzel elosztja a képet: a papír mindenhol egyformán fehér lesz, az árnyék eltűnik.
 *     A nyomtatott képeket és színes mezőket felismeri, azokat nem fehéríti ki.
 *  3. Élesít, és a papír zaját / anyagát fehérre, a szöveget sötétre húzza.
 *
 * Módok: 'color' (színes), 'gray' (szürke), 'bw' (fekete-fehér). Az eredeti képet nem változtatja,
 * ha a mód 'original'. Csak számol: nem tölt le, nem küld és nem tárol semmit.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Enhance = api;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const MODES = ['color', 'gray', 'bw', 'original'];
const GRID = 160;          // a rács hosszabb oldala (cella)
const PAPER = 230;         // ide kerül a papír szintje a fényelosztás után (0..255)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- 1. Papírfény becslése ---------- */
function buildGrid(d, w, h) {
  const cell = Math.max(6, Math.round(Math.max(w, h) / GRID));
  const gw = Math.max(2, Math.ceil(w / cell)), gh = Math.max(2, Math.ceil(h / cell));
  const n = gw * gh;
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), top = new Float32Array(n);
  const hist = new Uint32Array(64);
  const step = cell >= 12 ? 2 : 1;
  for (let gy = 0; gy < gh; gy++) {
    const y0 = Math.min(gy * cell, h - 1), y1 = Math.min(h, y0 + cell);
    for (let gx = 0; gx < gw; gx++) {
      const x0 = Math.min(gx * cell, w - 1), x1 = Math.min(w, x0 + cell);
      hist.fill(0);
      let cnt = 0;
      for (let y = y0; y < y1; y += step) {
        for (let x = x0, i = (y * w + x0) * 4; x < x1; x += step, i += 4 * step) {
          hist[(77 * d[i] + 150 * d[i + 1] + 29 * d[i + 2]) >> 10]++;
          cnt++;
        }
      }
      // a cella legvilágosabb 35%-ának átlaga: ez a papír, akkor is, ha szöveg van rajta
      let acc = 0, b = 63;
      while (b > 0 && (acc += hist[b]) < cnt * 0.03) b--;
      top[gy * gw + gx] = b * 4 + 2;
      acc = 0; b = 63;
      const need = cnt * 0.35;
      while (b > 0) { acc += hist[b]; if (acc >= need) break; b--; }
      const thr = b;
      let r = 0, g = 0, bl = 0, m = 0;
      for (let y = y0; y < y1; y += step) {
        for (let x = x0, i = (y * w + x0) * 4; x < x1; x += step, i += 4 * step) {
          if (((77 * d[i] + 150 * d[i + 1] + 29 * d[i + 2]) >> 10) < thr) continue;
          r += d[i]; g += d[i + 1]; bl += d[i + 2]; m++;
        }
      }
      const k = gy * gw + gx;
      R[k] = r / m; G[k] = g / m; B[k] = bl / m;
    }
  }
  return { cell, gw, gh, R, G, B, top };
}

// csúszóablakos maximum / minimum (a rácson kívüli részt nem veszi figyelembe)
function extreme(src, gw, gh, rad, max) {
  const tmp = new Float32Array(gw * gh), out = new Float32Array(gw * gh);
  const better = max ? (a, b) => (a > b ? a : b) : (a, b) => (a < b ? a : b);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      let v = src[y * gw + x];
      const a = Math.max(0, x - rad), b = Math.min(gw - 1, x + rad);
      for (let k = a; k <= b; k++) v = better(v, src[y * gw + k]);
      tmp[y * gw + x] = v;
    }
  }
  for (let y = 0; y < gh; y++) {
    const a = Math.max(0, y - rad), b = Math.min(gh - 1, y + rad);
    for (let x = 0; x < gw; x++) {
      let v = tmp[y * gw + x];
      for (let k = a; k <= b; k++) v = better(v, tmp[k * gw + x]);
      out[y * gw + x] = v;
    }
  }
  return out;
}
const closing = (src, gw, gh, rad) => extreme(extreme(src, gw, gh, rad, true), gw, gh, rad, false);

const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const pct = (sorted, f) => sorted[clamp(Math.floor(sorted.length * f), 0, sorted.length - 1)];

/* A rács részekre bontása és besorolása.
 *  - Részek: ahol a szomszédos cellák fénye és színe alig tér el (a lassú árnyék nem vág szét).
 *  - A legnagyobb világos rész a papír. A többi rész akkor is papír, ha csak árnyék választja el:
 *    színtelen, és vagy elmosódott a széle, vagy a lap széléig ér.
 *  - Ami éles szélű és a lap belsejében van, vagy más színű, az nyomtatott mező vagy kép.
 *  - Egyszínű mező: a szélén szinte mindenhol ugyanannyiszor sötétebb a papírnál. Ezzel az aránnyal
 *    visszaszámoljuk, milyen fény esik rá (így az árnyék a mezőn belül is eltűnik).
 * Visszatérés: bad (1 = a fényt a környezetből kell kitölteni), darkPage (sötét lap világos írással).
 * Az egyszínű mezők R, G, B értékét a rájuk eső papírfényre írja át. */
function findPrint(R, G, B, L, gw, gh, ref, topL) {
  const n = gw * gh;
  const ll = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ll[i] = Math.log(L[i] + 4);
    a[i] = Math.log((R[i] + 6) / (G[i] + 6));
    b[i] = Math.log((B[i] + 6) / (G[i] + 6));
  }
  // színtelen változásnál meredekebb átmenetet is egy résznek veszünk (árnyék széle)
  const near = (p, q) => {
    const c = Math.abs(a[p] - a[q]) + Math.abs(b[p] - b[q]);
    return c < 0.05 && Math.abs(ll[p] - ll[q]) < (c < 0.02 ? 0.09 : 0.05);
  };
  // Kapcsolat csak "széles kapun" át: a két oldalsó szomszédpár is illeszkedjen. Így egy-két véletlenül
  // egyforma fényű cellán (pl. a fotó szélén) nem folyik össze a papír és a kép.
  const link = (p, q, side, lo, hi) => near(p, q) && (!lo || near(p - side, q - side)) && (!hi || near(p + side, q + side));
  const lab = new Int32Array(n).fill(-1), stack = new Int32Array(n), regs = [];
  for (let s = 0; s < n; s++) {
    if (lab[s] >= 0) continue;
    const id = regs.length, cells = [];
    let sp = 0, l = 0;
    stack[sp++] = s; lab[s] = id;
    while (sp) {
      const p = stack[--sp], x = p % gw, y = (p / gw) | 0;
      cells.push(p); l += L[p];
      const u = y > 0, v = y < gh - 1, e = x > 0, f = x < gw - 1;
      if (e && lab[p - 1] < 0 && link(p, p - 1, gw, u, v)) { lab[p - 1] = id; stack[sp++] = p - 1; }
      if (f && lab[p + 1] < 0 && link(p, p + 1, gw, u, v)) { lab[p + 1] = id; stack[sp++] = p + 1; }
      if (u && lab[p - gw] < 0 && link(p, p - gw, 1, e, f)) { lab[p - gw] = id; stack[sp++] = p - gw; }
      if (v && lab[p + gw] < 0 && link(p, p + gw, 1, e, f)) { lab[p + gw] = id; stack[sp++] = p + gw; }
    }
    regs.push({ id, cells, size: cells.length, lum: l / cells.length, paper: false, fill: null });
  }

  const MIN = 12;
  let root = null, best = -1;
  for (const r of regs) {
    const v = r.size * Math.pow(clamp(r.lum / ref, 0, 1.1), 1.5);
    if (v > best) { best = v; root = r; }
  }
  root.paper = true;
  // sötét alapon világos írás? Ott a "papír" kifehérítése eltüntetné a szöveget.
  let glow = 0;
  for (const p of root.cells) if (topL[p] > L[p] * 1.5 && topL[p] - L[p] > 45) glow++;
  const darkPage = glow > root.size * 0.03;

  /* Egy rész viszonya a már ismert szomszédaihoz (ok(o): melyik szomszéd számít ismertnek). */
  const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const median = (v) => { const q = Float64Array.from(v).sort(); return q[q.length >> 1]; };
  const measure = (r, ok) => {
    let border = 0, rim = 0;
    const pairs = [], rows = new Map(), cols = new Map();
    for (const p of r.cells) {
      const x = p % gw, y = (p / gw) | 0;
      for (const [dx, dy] of DIR) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) { border++; continue; }
        if (lab[yy * gw + xx] === r.id) continue;
        rim++;
        for (let k = 1; k <= 5; k++) {          // az első ismert cella legfeljebb 5 cellán belül
          const xk = x + dx * k, yk = y + dy * k;
          if (xk < 0 || yk < 0 || xk >= gw || yk >= gh) break;
          const q = yk * gw + xk, o = regs[lab[q]];
          if (!ok(o) || o === r) continue;
          // a szinteket a határtól kicsit távolabb mérjük (ha van hely)
          let pi = p, qi = q;
          for (let t = 1; t <= 2; t++) {
            const xi = x - dx * t, yi = y - dy * t;
            if (xi >= 0 && yi >= 0 && xi < gw && yi < gh && lab[yi * gw + xi] === r.id) pi = yi * gw + xi;
            const xo = xk + dx * t, yo = yk + dy * t;
            if (xo >= 0 && yo >= 0 && xo < gw && yo < gh && lab[yo * gw + xo] === o.id) qi = yo * gw + xo;
          }
          pairs.push({ pi, qi, o, full: ll[pi] - ll[qi], step: ll[p] - ll[q], k });
          if (dy) rows.set(y, (rows.get(y) || 0) + 1); else cols.set(x, (cols.get(x) || 0) + 1);
          break;
        }
      }
    }
    if (!pairs.length) return null;
    const seen = pairs.length;
    const dl = median(pairs.map((q) => q.full));
    // a többség szerinti arány; a kilógók (pl. ahol épp az árnyék határa esik oda) nem számítanak
    const good = pairs.filter((q) => Math.abs(q.full - dl) < 0.06);
    const mean = (f) => good.reduce((s, q) => s + f(q), 0) / Math.max(1, good.length);
    const kr = mean((q) => Math.log((R[q.pi] + 1) / (R[q.qi] + 1)));
    const kg = mean((q) => Math.log((G[q.pi] + 1) / (G[q.qi] + 1)));
    const kb = mean((q) => Math.log((B[q.pi] + 1) / (B[q.qi] + 1)));
    let sharp = 0;
    for (const q of pairs) if (q.k <= 3 && Math.abs(q.step) > Math.abs(q.full) * 0.6) sharp++;
    // a lappal párhuzamos egyenesekre eső határ aránya (téglalap alakú mező, kép)
    const lines = (m) => {
      const v = [...m.entries()].map(([k, c]) => [k, c + (m.get(k + 1) || 0)]).sort((p, q) => q[1] - p[1]);
      const first = v[0], second = first && v.find((e) => Math.abs(e[0] - first[0]) > 2);
      return [first ? first[1] : 0, second ? second[1] : 0];
    };
    const lr = lines(rows), lc = lines(cols);
    return {
      touch: border / (rim + border), contact: seen / Math.max(1, rim), seen, dl,
      chroma: Math.abs(mean((q) => a[q.pi] - a[q.qi])) + Math.abs(mean((q) => b[q.pi] - b[q.qi])),
      sharp: sharp / seen, steady: good.length / seen,
      straight: Math.max(lr[0], lc[0]) / seen, rect: Math.min(1, (lr[0] + lr[1] + lc[0] + lc[1]) / seen),
      k: [Math.exp(kr), Math.exp(kg), Math.exp(kb)], pairs: good
    };
  };

  // terjesztés: ami papírnak bizonyul, az a szomszédai megítélésében is számít
  const isPaper = (o) => o.paper;
  for (let round = 0, changed = true; round < 8 && changed; round++) {
    changed = false;
    for (const r of regs) {
      if (r.paper || r.size < MIN) continue;
      const m = measure(r, isPaper);
      if (!m) continue;
      const box = m.rect > 0.72 && m.touch < 0.05;      // téglalap a lap belsejében: mező vagy kép
      let paper = false;
      if (r.lum < ref * 0.24 || m.chroma > 0.24) paper = false;            // túl sötét vagy más színű
      else if (box && Math.abs(m.dl) > 0.035) paper = false;
      else if (m.sharp < 0.5 && m.chroma < 0.13) paper = true;             // elmosódott árnyék
      else if (m.dl > 0.03 && m.chroma < 0.13) paper = true;               // a papírnál is világosabb rész
      else if (m.touch > 0.05 && m.chroma < 0.2) {
        // a lap széléig érő, éles szélű, színtelen rész: árnyék vagy hajtás.
        // Kivétel: a lappal párhuzamos, egyenes szélű, erősen elütő sáv (fejléc).
        paper = !(m.straight > 0.7 && Math.abs(m.dl) > 0.28);
      }
      if (paper) { r.paper = true; changed = true; }
    }
  }

  // egyszínű mezők: előbb a papírral érintkezők, aztán a mezőn belüli árnyékos részek
  for (const r of regs) {
    if (r.paper || r.size < MIN) continue;
    const m = measure(r, isPaper);
    if (m && m.contact > 0.4 && m.seen >= 8 && m.steady > 0.6) r.fill = m.k;
  }
  for (let round = 0, changed = true; round < 4 && changed; round++) {
    changed = false;
    for (const r of regs) {
      if (r.paper || r.fill || r.size < MIN) continue;
      const m = measure(r, (o) => !!o.fill);
      if (!m || m.contact < 0.4 || m.chroma > 0.1 || m.rect > 0.72 || Math.abs(m.dl) > 1.2) continue;
      const o = m.pairs.length ? m.pairs[m.pairs.length >> 1].o : null;
      if (o) { r.fill = o.fill; changed = true; }
    }
  }

  // kitöltendő cellák: képek, apró részek, és a mezők szélén a vegyes cellák
  const bad = new Uint8Array(n), tint = new Float32Array(n).fill(1);
  for (const r of regs) {
    if (r.paper) continue;
    if (r.size < MIN) {
      // éles árnyék keskeny határa két papírrész közt: maradhat (a finom papírszint kezeli)
      for (const p of r.cells) {
        const x = p % gw, y = (p / gw) | 0;
        const side = (dx, dy) => {
          for (let k = 1; k <= 4; k++) {
            const xx = x + dx * k, yy = y + dy * k;
            if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) return true;
            const o = regs[lab[yy * gw + xx]];
            if (o.paper) return true;
            if (o.size >= MIN) return false;
          }
          return false;
        };
        if (!((side(1, 0) && side(-1, 0)) || (side(0, 1) && side(0, -1)))) bad[p] = 1;
      }
      continue;
    }
    for (const p of r.cells) {
      const x = p % gw, y = (p / gw) | 0;
      let inner = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
        const q = yy * gw + xx;
        if (lab[q] === r.id) continue;
        inner = false;
        if (regs[lab[q]].paper) bad[q] = 1;
      }
      if (r.fill && inner) {
        R[p] /= r.fill[0]; G[p] /= r.fill[1]; B[p] /= r.fill[2];
        tint[p] = L[p] / Math.max(1, lum(R[p], G[p], B[p]));
      } else bad[p] = 1;
    }
  }
  for (let i = 0; i < n; i++) if (bad[i]) tint[i] = 0;
  return { bad, darkPage, tint };
}

function estimatePaper(d, w, h) {
  const g = buildGrid(d, w, h);
  const { gw, gh } = g, n = gw * gh;
  // a betűk és vékony vonalak "betömése": csak a papír (és a nagyobb mezők) szintje marad
  const R = closing(g.R, gw, gh, 2), G = closing(g.G, gw, gh, 2), B = closing(g.B, gw, gh, 2);
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = Math.max(1, lum(R[i], G[i], B[i]));
  const ref = pct(Float32Array.from(L).sort(), 0.8);

  // nyomtatott mezők, képek kizárása: ezek fényét majd a környező papírból vesszük
  const { bad, darkPage, tint } = findPrint(R, G, B, L, gw, gh, ref, g.top);

  // ha alig marad papír (fénykép, borító), nem találgatunk
  let good = 0;
  for (let i = 0; i < n; i++) if (!bad[i]) good++;
  const paperShare = good / n;
  if (paperShare >= 0.3 && good < n) for (const ch of [R, G, B]) inpaint(ch, bad, gw, gh);
  for (const ch of [R, G, B]) smooth(ch, gw, gh);
  return { cell: g.cell, gw, gh, R, G, B, paperShare, ref, darkPage, tint };
}

function inpaint(v, bad, gw, gh) {
  // piramis: minden szinten a jó cellák átlaga, visszafelé ezzel töltünk
  const levels = [{ v: Float32Array.from(v), k: Float32Array.from(bad, (b) => (b ? 0 : 1)), w: gw, h: gh }];
  while (levels[levels.length - 1].w > 2 || levels[levels.length - 1].h > 2) {
    const p = levels[levels.length - 1];
    const w2 = Math.max(1, Math.ceil(p.w / 2)), h2 = Math.max(1, Math.ceil(p.h / 2));
    const nv = new Float32Array(w2 * h2), nk = new Float32Array(w2 * h2);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x, j = (y >> 1) * w2 + (x >> 1);
      nv[j] += p.v[i] * p.k[i]; nk[j] += p.k[i];
    }
    for (let j = 0; j < nv.length; j++) if (nk[j] > 0) { nv[j] /= nk[j]; nk[j] = 1; }
    levels.push({ v: nv, k: nk, w: w2, h: h2 });
    if (w2 === 1 && h2 === 1) break;
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const a = levels[l], b = levels[l + 1];
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x;
      if (a.k[i] > 0) continue;
      const fx = clamp((x + 0.5) / 2 - 0.5, 0, b.w - 1), fy = clamp((y + 0.5) / 2 - 0.5, 0, b.h - 1);
      const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;
      a.v[i] = (b.v[y0 * b.w + x0] * (1 - tx) + b.v[y0 * b.w + x1] * tx) * (1 - ty) +
               (b.v[y1 * b.w + x0] * (1 - tx) + b.v[y1 * b.w + x1] * tx) * ty;
    }
  }
  const f = levels[0].v;
  for (let it = 0; it < 12; it++) {   // a kitöltött rész simítása
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (!bad[i]) continue;
      let s = 0, k = 0;
      if (x > 0) { s += f[i - 1]; k++; } if (x < gw - 1) { s += f[i + 1]; k++; }
      if (y > 0) { s += f[i - gw]; k++; } if (y < gh - 1) { s += f[i + gw]; k++; }
      f[i] = s / k;
    }
  }
  v.set(f);
}

// élmegőrző simítás: a rácszajt eltünteti, az éles árnyékhatárt nem mossa el
function smooth(v, gw, gh) {
  const s = Float32Array.from(v);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const c = s[y * gw + x];
    let a = 0, k = 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
      const q = s[yy * gw + xx], r = (q - c) / (0.07 * c + 1);
      const wgt = 1 / ((1 + (dx * dx + dy * dy) * 0.4) * (1 + r * r * r * r));
      a += q * wgt; k += wgt;
    }
    v[y * gw + x] = a / k;
  }
}

/* Negyedakkora képen a papír fénye képpont közelében (a betűk vonalait betömve): az éles árnyékhatár
 * mentén ez mondja meg, hol tart az átmenet. Csak akkor kell, ha van ilyen határ. */
function finePaper(d, w, h) {
  const Q = 4, fw = Math.ceil(w / Q), fh = Math.ceil(h / Q);
  const v = new Float32Array(fw * fh);
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    let s = 0, k = 0;
    for (let yy = y * Q; yy < Math.min(h, y * Q + Q); yy++) for (let xx = x * Q, i = (yy * w + xx) * 4; xx < Math.min(w, x * Q + Q); xx++, i += 4) {
      s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; k++;
    }
    v[y * fw + x] = s / k;
  }
  return { Q, fw, fh, v: closing(v, fw, fh, 4) };
}

const STEP = 0.07;         // ennél nagyobb ugrás két szomszédos rácspont közt: éles árnyékhatár
function hasSteps(P) {
  const { gw, gh, R, G, B } = P;
  const l = (i) => lum(R[i], G[i], B[i]);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, c = l(i);
    if (x < gw - 1 && Math.abs(l(i + 1) - c) > STEP * 0.6 * c) return true;
    if (y < gh - 1 && Math.abs(l(i + gw) - c) > STEP * 0.6 * c) return true;
  }
  return false;
}

/* ---------- 2. A fény kiegyenlítése (helyben, 8 biten) ---------- */
function flatten(d, w, h, P, L) {
  const { cell, gw, gh, R, G, B } = P;
  const GL = new Float32Array(gw * gh);
  for (let i = 0; i < GL.length; i++) GL[i] = lum(R[i], G[i], B[i]);
  const fine = P.fine;
  const lowL = fine && extreme(GL, gw, gh, 1, false), highL = fine && extreme(GL, gw, gh, 1, true);
  for (let y = 0; y < h; y++) {
    const fy = clamp((y + 0.5) / cell - 0.5, 0, gh - 1);
    const y0 = Math.min(gh - 2, fy | 0), ty = fy - y0;
    const ra = y0 * gw, rb = ra + gw;
    let x = 0;
    for (let gx = -1; gx < gw && x < w; gx++) {
      // a két rácsközép közti szakasz
      const xEnd = gx + 1 >= gw ? w : Math.min(w, Math.ceil((gx + 1.5) * cell - 0.5));
      if (xEnd <= x) continue;
      const c0 = clamp(gx, 0, gw - 1), c1 = clamp(gx + 1, 0, gw - 1);
      const a0 = ra + c0, a1 = ra + c1, b0 = rb + c0, b1 = rb + c1;
      const l0 = GL[a0], l1 = GL[a1], l2 = GL[b0], l3 = GL[b1];
      let mx = 1, mn = 1;
      // a finom szint csak ott használható, ahol mind a négy rácspont papír (vagy ugyanaz a mező)
      const T = P.tint, k = T[a0];
      if (fine && k > 0 && Math.abs(T[a1] - k) < 0.03 && Math.abs(T[b0] - k) < 0.03 && Math.abs(T[b1] - k) < 0.03) {
        mx = Math.max(highL[a0], highL[a1], highL[b0], highL[b1]);
        mn = Math.min(lowL[a0], lowL[a1], lowL[b0], lowL[b1]);
      }
      const xs = (gx + 0.5) * cell;       // a bal rácsközép helye
      if (!fine || mx - mn < mx * STEP) {
        const r0 = R[a0] + (R[b0] - R[a0]) * ty, r1 = R[a1] + (R[b1] - R[a1]) * ty;
        const g0 = G[a0] + (G[b0] - G[a0]) * ty, g1 = G[a1] + (G[b1] - G[a1]) * ty;
        const e0 = B[a0] + (B[b0] - B[a0]) * ty, e1 = B[a1] + (B[b1] - B[a1]) * ty;
        for (let i = (y * w + x) * 4; x < xEnd; x++, i += 4) {
          const t = clamp((x + 0.5 - xs) / cell, 0, 1);
          const r = d[i] * PAPER / (r0 + (r1 - r0) * t + 0.5);
          const g = d[i + 1] * PAPER / (g0 + (g1 - g0) * t + 0.5);
          const b = d[i + 2] * PAPER / (e0 + (e1 - e0) * t + 0.5);
          d[i] = r; d[i + 1] = g; d[i + 2] = b;
          L[y * w + x] = Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b);
        }
      } else {
        // éles árnyékhatár: a színt a rácsból, a fényt a finom papírszintből vesszük
        for (let i = (y * w + x) * 4; x < xEnd; x++, i += 4) {
          const t = clamp((x + 0.5 - xs) / cell, 0, 1);
          const w0 = (1 - t) * (1 - ty), w1 = t * (1 - ty), w2 = (1 - t) * ty, w3 = t * ty;
          const qx = clamp((x + 0.5) / fine.Q - 0.5, 0, fine.fw - 1), qy = clamp((y + 0.5) / fine.Q - 0.5, 0, fine.fh - 1);
          const ux = Math.min(fine.fw - 2, qx | 0), uy = Math.min(fine.fh - 2, qy | 0), sx = qx - ux, sy = qy - uy, o = uy * fine.fw + ux;
          const f = (fine.v[o] * (1 - sx) + fine.v[o + 1] * sx) * (1 - sy) + (fine.v[o + fine.fw] * (1 - sx) + fine.v[o + fine.fw + 1] * sx) * sy;
          const s = PAPER * (l0 * w0 + l1 * w1 + l2 * w2 + l3 * w3) / clamp(f / k, mn * 0.96, mx * 1.02);
          const r = d[i] * s / (R[a0] * w0 + R[a1] * w1 + R[b0] * w2 + R[b1] * w3 + 0.5);
          const g = d[i + 1] * s / (G[a0] * w0 + G[a1] * w1 + G[b0] * w2 + G[b1] * w3 + 0.5);
          const b = d[i + 2] * s / (B[a0] * w0 + B[a1] * w1 + B[b0] * w2 + B[b1] * w3 + 0.5);
          d[i] = r; d[i + 1] = g; d[i + 2] = b;
          L[y * w + x] = Math.min(255, 0.299 * r + 0.587 * g + 0.114 * b);
        }
      }
    }
  }
}

/* ---------- 3. Zaj, fehérpont, feketepont ---------- */
function levels(L) {
  const hist = new Float64Array(256);
  for (let i = 0; i < L.length; i += 3) hist[L[i]]++;
  const sm = new Float64Array(256);
  let total = 0;
  for (let i = 0; i < 256; i++) {
    total += hist[i];
    sm[i] = (hist[Math.max(0, i - 1)] + 2 * hist[i] + hist[Math.min(255, i + 1)]) / 4;
  }
  let peak = PAPER;
  for (let i = 190; i < 254; i++) if (sm[i] > sm[peak]) peak = i;
  // a zaj a csúcs világos oldaláról is mérhető, ott a halvány írás nem zavar bele
  const width = (dir) => {
    let k = 1;
    while (k < 40 && peak + dir * k >= 0 && peak + dir * k < 256 && sm[peak + dir * k] > sm[peak] * 0.6) k++;
    const a = sm[peak + dir * (k - 1)], b = sm[clamp(peak + dir * k, 0, 255)];
    return k - 1 + (a > b ? clamp((a - sm[peak] * 0.6) / (a - b), 0, 1) : 0);
  };
  const left = width(-1), right = peak < 250 ? width(1) : left;
  const sigma = Math.max(1.2, Math.min(left, right * 1.25));
  let acc = 0, black = 0;
  while (black < 255 && (acc += hist[black]) < total * 0.004) black++;
  return { peak, sigma, black };
}

function toneCurve(lo, hi, gamma) {
  const t = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) t[i] = 255 * Math.pow(clamp((i - lo) / (hi - lo), 0, 1), gamma);
  return t;
}

// 5 pontos binomiális elmosás (élesítéshez)
function blur5(src, w, h) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) {
      const a = src[o + (x > 1 ? x - 2 : 0)], b = src[o + (x > 0 ? x - 1 : 0)], c = src[o + x];
      const e = src[o + (x < w - 1 ? x + 1 : w - 1)], f = src[o + (x < w - 2 ? x + 2 : w - 1)];
      tmp[o + x] = (a + f + 4 * (b + e) + 6 * c + 8) >> 4;
    }
  }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    const a = Math.max(0, y - 2) * w, b = Math.max(0, y - 1) * w;
    const e = Math.min(h - 1, y + 1) * w, f = Math.min(h - 1, y + 2) * w;
    for (let x = 0; x < w; x++) out[o + x] = (tmp[a + x] + tmp[f + x] + 4 * (tmp[b + x] + tmp[e + x]) + 6 * tmp[o + x] + 8) >> 4;
  }
  return out;
}

/* A vágás szélén / sarkában maradt asztaldarabkák fehérítése. Szöveghez nem nyúlhat, ezért csak
 *  a) a szélen végigfutó vékony csíkot (a szélen a jellemző vastagságig; a csíkhoz érő betű kiugrás,
 *     azt nem követjük), és
 *  b) a szélhez tapadó TÖMÖR foltot tisztítja (vonal, betű nem tömör). A mélyen benyúló vagy nagy
 *     folt valódi tartalom (kép, színes sáv), az marad. */
function trimEdges(d, L, w, h, peak) {
  const long = Math.max(w, h), paper = peak * 0.9;
  const isPaper = (i) => {
    if (L[i] < paper) return false;
    const j = i * 4;
    return Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]) < 34;
  };
  const white = (i) => { const j = i * 4; d[j] = d[j + 1] = d[j + 2] = L[i] = peak; };
  const todo = [];           // előbb mindent felmérünk az érintetlen képen, a végén fehérítünk

  // b) tömör foltok, 4x4-es blokkokon
  const Q = 4, bw = Math.floor(w / Q), bh = Math.floor(h / Q);
  if (bw > 12 && bh > 12) {
    const deep = Math.max(3, Math.round(long * 0.045 / Q)), maxArea = bw * bh * 0.012;
    const depth = (x, y) => Math.min(x, y, bw - 1 - x, bh - 1 - y);
    const M = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (depth(x, y) > deep + 2) { x = Math.max(x, bw - deep - 4); if (depth(x, y) > deep + 2) continue; }
      let n = 0;
      for (let yy = 0; yy < Q; yy++) for (let xx = 0; xx < Q; xx++) if (!isPaper((y * Q + yy) * w + x * Q + xx)) n++;
      if (n >= 10) M[y * bw + x] = 1;
    }
    // nyitás 3x3-as blokkal (a képen kívüli rész "asztal"): a vonalak és betűk kiesnek
    const at = (A, x, y) => (x < 0 || y < 0 || x >= bw || y >= bh ? 1 : A[y * bw + x]);
    const E = new Uint8Array(bw * bh), O = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (!M[y * bw + x]) continue;
      let all = 1;
      for (let q = 0; q < 9 && all; q++) all = at(M, x + (q % 3) - 1, y + ((q / 3) | 0) - 1);
      E[y * bw + x] = all;
    }
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      if (!M[y * bw + x]) continue;
      for (let q = 0; q < 9; q++) {
        const xx = x + (q % 3) - 1, yy = y + ((q / 3) | 0) - 1;
        if (xx >= 0 && yy >= 0 && xx < bw && yy < bh && E[yy * bw + xx]) { O[y * bw + x] = 1; break; }
      }
    }
    const seen = new Uint8Array(bw * bh);
    for (let s = 0; s < bw * bh; s++) {
      if (seen[s] || !O[s] || depth(s % bw, (s / bw) | 0) > 0) continue;
      const comp = [s];
      seen[s] = 1;
      let content = false;
      for (let k = 0; k < comp.length; k++) {
        const x = comp[k] % bw, y = (comp[k] / bw) | 0;
        if (depth(x, y) >= deep) content = true;
        for (let q = 0; q < 4; q++) {
          const xx = x + (q === 0 ? 1 : q === 1 ? -1 : 0), yy = y + (q === 2 ? 1 : q === 3 ? -1 : 0);
          if (xx < 0 || yy < 0 || xx >= bw || yy >= bh) continue;
          const i = yy * bw + xx;
          if (!seen[i] && O[i]) { seen[i] = 1; comp.push(i); }
        }
      }
      if (content || comp.length > maxArea) continue;
      todo.push(() => {
        for (const p of comp) {
          const x = (p % bw) * Q, y = ((p / bw) | 0) * Q;
          const right = x + Q >= bw * Q ? w : Math.min(w, x + Q + 3), bottom = y + Q >= bh * Q ? h : Math.min(h, y + Q + 3);
          for (let yy = Math.max(0, y - 3); yy < bottom; yy++) for (let xx = Math.max(0, x - 3); xx < right; xx++) white(yy * w + xx);
        }
      });
    }
  }

  // a) vékony csík a szélek mentén
  const max = Math.max(3, Math.round(long * 0.011));
  const side = (count, start, along, inward, limit) => {
    const run = new Uint16Array(count), cut = new Uint16Array(count);
    for (let i = 0; i < count; i++) {
      let k = 0;
      const o = start + i * along;
      while (k < limit && !isPaper(o + k * inward)) k++;
      run[i] = k;
    }
    // futó medián: a csík jellemző vastagsága az adott helyen
    const half = Math.max(8, Math.round(long * 0.014)), hist = new Uint32Array(limit + 1);
    let n = 0;
    for (let i = 0; i < Math.min(count, half); i++) { hist[run[i]]++; n++; }
    for (let i = 0; i < count; i++) {
      if (i + half < count) { hist[run[i + half]]++; n++; }
      if (i - half - 1 >= 0) { hist[run[i - half - 1]]--; n--; }
      let acc = 0, m = 0;
      while (m < limit && (acc += hist[m]) * 2 < n) m++;
      if (m > 0 && m < limit) cut[i] = Math.min(run[i], m + 2);
    }
    todo.push(() => {
      for (let i = 0; i < count; i++) {
        const o = start + i * along;
        for (let q = 0; q <= cut[i] && q < limit && cut[i]; q++) white(o + q * inward);
      }
    });
  };
  side(h, 0, w, 1, Math.min(max, w));
  side(h, w - 1, w, -1, Math.min(max, w));
  side(w, 0, 1, w, Math.min(max, h));
  side(w, (h - 1) * w, 1, -w, Math.min(max, h));
  for (const f of todo) f();
}

/* Cellánként: a tinta (sötét), a közép és a háttér szintje a kiegyenlített képen. */
function cellLevels(V, w, h) {
  const cell = Math.max(6, Math.round(Math.max(w, h) / GRID));
  const gw = Math.max(2, Math.ceil(w / cell)), gh = Math.max(2, Math.ceil(h / cell)), n = gw * gh;
  const ink = new Float32Array(n), med = new Float32Array(n), loc = new Float32Array(n), high = new Float32Array(n);
  const hist = new Uint32Array(64);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    hist.fill(0);
    let cnt = 0;
    const y0 = Math.min(gy * cell, h - 1), x0 = Math.min(gx * cell, w - 1);
    const y1 = Math.min(h, y0 + cell), x1 = Math.min(w, x0 + cell);
    for (let y = y0; y < y1; y++) for (let x = x0, i = y * w + x0; x < x1; x++, i++) { hist[V[i] >> 2]++; cnt++; }
    const at = (f) => { let acc = 0, b = 0; while (b < 63 && (acc += hist[b]) < cnt * f) b++; return b * 4 + 2; };
    const k = gy * gw + gx;
    ink[k] = at(0.04); med[k] = at(0.5); loc[k] = at(0.75); high[k] = at(0.96);
  }
  return { cell, gw, gh, ink, med, loc, high };
}

// egy rács értéke egy képsor minden pontján (az x irányú súlyokat egyszer számoljuk ki)
function gridSampler(c, w) {
  const ix = new Uint16Array(w), tx = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const fx = clamp((x + 0.5) / c.cell - 0.5, 0, c.gw - 1);
    ix[x] = Math.min(c.gw - 2, fx | 0); tx[x] = fx - ix[x];
  }
  const line = new Float32Array(c.gw);
  return (v, y, out) => {
    const fy = clamp((y + 0.5) / c.cell - 0.5, 0, c.gh - 1), y0 = Math.min(c.gh - 2, fy | 0), ty = fy - y0;
    const a = y0 * c.gw, b = a + c.gw;
    for (let i = 0; i < c.gw; i++) line[i] = v[a + i] + (v[b + i] - v[a + i]) * ty;
    for (let x = 0; x < w; x++) { const k = ix[x]; out[x] = line[k] + (line[k + 1] - line[k]) * tx[x]; }
  };
}

/* Halvány írás (ceruza, kopott nyomtatás) erősítése: ahol a háttér papír, de a legsötétebb pont is
 * csak szürke, ott a feketepontot helyben feljebb húzzuk. Színes mezőkhöz nem nyúl. */
function faintBoost(L, w, h, lv, lo) {
  const c = cellLevels(L, w, h), { gw, gh } = c, n = gw * gh, pk = lv.peak;
  const field = extreme(closing(c.loc, gw, gh, 1), gw, gh, 2, false);   // sötétebb mező van-e a közelben
  const ink = extreme(c.ink, gw, gh, 5, false);
  boxBlur(ink, gw, gh, 5); boxBlur(ink, gw, gh, 5);
  const want = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = ink[i] / pk;
    const on = clamp((field[i] / pk - 0.9) / 0.05, 0, 1) * clamp((0.92 - k) / 0.06, 0, 1);
    want[i] = lo + Math.max(0, clamp((k - 0.13) * pk, lo, 0.52 * pk) - lo) * on;
  }
  boxBlur(want, gw, gh, 1);
  return { c, want };
}

function boxBlur(v, gw, gh, r) {
  const t = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let s = 0, k = 0;
    for (let q = Math.max(0, x - r); q <= Math.min(gw - 1, x + r); q++) { s += v[y * gw + q]; k++; }
    t[y * gw + x] = s / k;
  }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let s = 0, k = 0;
    for (let q = Math.max(0, y - r); q <= Math.min(gh - 1, y + r); q++) { s += t[q * gw + x]; k++; }
    v[y * gw + x] = s / k;
  }
}

/* Sötét mezőn (0..1): 1 = sötét írás van rajta, a mező legyen fehér; 0 = világos írás, maradjon fekete. */
function fieldPolarity(c, peak) {
  const { gw, gh, ink, med, high } = c, n = gw * gh;
  const dark = new Float32Array(n), light = new Float32Array(n), out = new Float32Array(n);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, m = med[i];
    if (m > 0.7 * peak) continue;
    // csak a mező belsejében mérünk: a széleken a szomszéd papír is "világos írásnak" látszana
    let inside = true;
    for (let dy = -2; dy <= 2 && inside; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue;
      if (med[yy * gw + xx] > 0.78 * peak) { inside = false; break; }
    }
    if (!inside) continue;
    dark[i] = Math.max(0, m - ink[i] - 0.06 * peak); light[i] = Math.max(0, high[i] - m - 0.06 * peak);
  }
  boxBlur(dark, gw, gh, 6); boxBlur(light, gw, gh, 6);
  for (let i = 0; i < n; i++) {
    const s = dark[i] + light[i];
    out[i] = s < 0.004 * peak ? (med[i] > 0.42 * peak ? 1 : 0) : dark[i] > light[i] * 1.2 ? 1 : 0;
  }
  return out;
}

/* ---------- Fekete-fehér: helyi küszöb, finom átmenettel ---------- */
function toBlackWhite(d, L, S, w, h, lv) {
  const { peak, sigmaF } = lv;
  // színes toll / pecsét se tűnjön el: a legsötétebb csatornát is beszámítjuk
  const V = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < V.length; i++, j += 4) {
    const mn = Math.min(d[j], d[j + 1], d[j + 2]);
    V[i] = clamp(0.6 * S[i] + 0.4 * mn, 0, 255);
  }
  const c = cellLevels(V, w, h);
  const ink = extreme(c.ink, c.gw, c.gh, 2, false);
  const loc = extreme(closing(c.loc, c.gw, c.gh, 2), c.gw, c.gh, 1, false);
  smooth(ink, c.gw, c.gh); smooth(loc, c.gw, c.gh);
  // A küszöb a helyi háttér és a helyi tinta között van. Világos színes mező: fehér lesz, a szöveg
  // rajta fekete. Sötét mező (0,62 alatt): fekete marad, rajta a világos szöveg fehér.
  const least = Math.max(0.095 * peak, 3.6 * sigmaF), darkField = 0.62 * peak, soft = 0.055 * peak;
  const field = fieldPolarity(c, peak);
  const rowK = new Float32Array(w), rowB = new Float32Array(w), rowF = new Float32Array(w), gridRow = gridSampler(c, w);
  for (let y = 0; y < h; y++) {
    gridRow(ink, y, rowK); gridRow(loc, y, rowB); gridRow(field, y, rowF);
    for (let x = 0, i = y * w, j = i * 4; x < w; x++, i++, j += 4) {
      const bg = Math.min(rowB[x], peak);
      const T = bg < darkField && rowF[x] < 0.5 ? darkField : bg - Math.max(least * Math.min(1, bg / darkField), 0.45 * (bg - rowK[x]));
      const v = clamp((V[i] - (T - soft)) / (2 * soft), 0, 1);
      d[j] = d[j + 1] = d[j + 2] = 255 * v * v * (3 - 2 * v);
    }
  }
  // magányos fekete pöttyök törlése
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const j = (y * w + x) * 4;
    if (d[j] > 110) continue;
    const s = w * 4;
    if (d[j - 4] > 200 && d[j + 4] > 200 && d[j - s] > 200 && d[j + s] > 200 &&
        d[j - s - 4] > 200 && d[j - s + 4] > 200 && d[j + s - 4] > 200 && d[j + s + 4] > 200) d[j] = d[j + 1] = d[j + 2] = 255;
  }
}

/* ---------- Fő belépési pont: helyben átírja az RGBA adatot ---------- */
function process(data, w, h, mode) {
  if (mode === 'original' || !MODES.includes(mode)) return { mode: 'original' };
  const P = estimatePaper(data, w, h);
  const photo = P.paperShare < 0.3 || P.darkPage;
  if (photo) {
    // fénykép vagy borító: nincs mit fehéríteni, csak óvatosan világosítunk az egész képen
    const k = clamp(235 / Math.max(P.ref, 1), 1, 1.35);
    for (const ch of [P.R, P.G, P.B]) ch.fill(PAPER / k);
  }
  const L = new Uint8Array(w * h);
  if (!photo && hasSteps(P)) P.fine = finePaper(data, w, h);
  flatten(data, w, h, P, L);
  const lv = levels(L);
  if (!photo) trimEdges(data, L, w, h, lv.peak);

  // élesítés a fényességen, a zajt kihagyva
  const F = blur5(L, w, h);
  // A papír zaját a simított képpel szűrjük, a valódi éleket (a zajnál nagyobb eltérést) élesítjük.
  const core = Math.min(10, 1.6 * lv.sigma), amount = photo ? 0.5 : 1.1;
  const sharp = new Int16Array(511);
  for (let i = -255; i <= 255; i++) {
    sharp[i + 255] = photo ? (Math.abs(i) <= core ? 0 : Math.round((i - Math.sign(i) * core) * amount))
      : Math.round(-i + Math.sign(i) * Math.max(0, Math.abs(i) - core) * (1 + amount));
  }
  lv.sigmaF = levels(F).sigma;

  const hi = photo ? 250 : clamp(lv.peak - Math.max(3 * lv.sigmaF, 0.04 * lv.peak), 0.8 * lv.peak, 0.96 * lv.peak);
  const lo = photo ? 0 : 0.025 * lv.peak;
  const n = w * h;

  if (mode === 'bw') {
    const S = new Uint8Array(n);
    for (let i = 0; i < n; i++) S[i] = clamp(L[i] + sharp[L[i] - F[i] + 255], 0, 255);
    toBlackWhite(data, L, S, w, h, lv);
  } else {
    const boost = photo ? null : faintBoost(L, w, h, lv, lo);
    const STEPS = 24, top = 0.52 * lv.peak, tones = [];
    for (let k = 0; k <= STEPS; k++) tones.push(toneCurve(lo + (top - lo) * k / STEPS, hi, photo ? 1 : 1 + 0.14 * Math.min(1, k / 3)));
    const row = new Float32Array(w), scale = STEPS / Math.max(1, top - lo);
    const gridRow = boost && gridSampler(boost.c, w);
    const gray = mode === 'gray';
    for (let y = 0; y < h; y++) {
      if (boost) gridRow(boost.want, y, row); else row.fill(lo);
      for (let x = 0, i = y * w, j = i * 4; x < w; x++, i++, j += 4) {
        const tone = tones[clamp(Math.round((row[x] - lo) * scale), 0, STEPS)];
        const s = sharp[L[i] - F[i] + 255];
        if (gray) { data[j] = data[j + 1] = data[j + 2] = tone[clamp(L[i] + s, 0, 255)]; continue; }
        let r = data[j], g = data[j + 1], b = data[j + 2];
        if (!photo) {
          // halvány elszíneződés (lámpafény a gyűrődésben, zaj): szürkére húzzuk, a valódi szín marad
          const l = L[i], c = Math.max(r, g, b) - Math.min(r, g, b);
          if (c < 19) {
            const q = c < 7 ? 0 : (c - 7) / 12;
            r = l + (r - l) * q; g = l + (g - l) * q; b = l + (b - l) * q;
          }
        }
        data[j] = tone[clamp((r + s) | 0, 0, 255)];
        data[j + 1] = tone[clamp((g + s) | 0, 0, 255)];
        data[j + 2] = tone[clamp((b + s) | 0, 0, 255)];
      }
    }
  }
  return { mode, photo, paperShare: P.paperShare, sigma: lv.sigma, sigmaF: lv.sigmaF, peak: lv.peak, hi, lo };
}

return { process, MODES };
});
