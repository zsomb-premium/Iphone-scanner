(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

const MAX_SRC = 3000;   // a kamerakép legnagyobb oldala feldolgozás előtt
const MAX_OUT = 2600;   // a körbevágott oldal legnagyobb oldala
const FORMAT_NAMES = { pdf: 'PDF', jpg: 'JPG', png: 'PNG' };

/* ------------------------------------------------------------------ */
/* Tárolás és beállítások                                             */
/* ------------------------------------------------------------------ */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* nem baj */ }
  }
};

// Minden funkció alapból be van kapcsolva, a formátum PDF.
const settings = Object.assign(
  { format: 'pdf', shake: true, autoCrop: true, streak: true },
  store.get('szk.settings', {})
);
const saveSettings = () => store.set('szk.settings', settings);

/* ------------------------------------------------------------------ */
/* Napi sorozat                                                       */
/* ------------------------------------------------------------------ */
let streakIncreased = false;

function dayNumber(date = new Date()) {
  // A helyi naptári nap sorszáma (nyári időszámítástól független).
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

function registerOpen() {
  const today = dayNumber();
  const st = store.get('szk.streak', { count: 0, last: null });
  if (st.last === null) {
    st.count = 1; st.last = today; streakIncreased = true;
  } else {
    const diff = today - st.last;
    if (diff === 1) { st.count += 1; st.last = today; streakIncreased = true; }
    else if (diff > 1) { st.count = 1; st.last = today; streakIncreased = true; }
    // diff === 0: ma már megnyitottad; diff < 0: az óra átállítva, nem bántjuk
  }
  store.set('szk.streak', st);
  return st.count;
}

function renderStreak() {
  const count = store.get('szk.streak', { count: 1 }).count;
  $('#streak-count').textContent = count;
  $('#streak').hidden = !settings.streak;
  const flame = document.querySelector('.flame');
  flame.classList.remove('pop');
  if (streakIncreased) { void flame.offsetWidth; flame.classList.add('pop'); streakIncreased = false; }
}

/* ------------------------------------------------------------------ */
/* Nézetek                                                            */
/* ------------------------------------------------------------------ */
let current = 'home';
function show(name) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  current = name;
}

let toastTimer = null;
function toast(text, ms = 3500) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ------------------------------------------------------------------ */
/* Kamera                                                             */
/* ------------------------------------------------------------------ */
const video = $('#video');
let stream = null;

const cameraLive = () => stream && stream.getVideoTracks().some((t) => t.readyState === 'live');

async function startCamera() {
  $('#cam-msg').hidden = true;
  if (cameraLive()) {
    if (video.srcObject !== stream) video.srcObject = stream;
    video.play().catch(() => {});
    return true;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showCamMessage('Ez a böngésző nem tudja használni a kamerát. A 🖼 gombbal képet választhatsz.');
    return false;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
      audio: false
    });
    video.srcObject = stream;
    await video.play().catch(() => {});
    return true;
  } catch (e) {
    stream = null;
    showCamMessage('A kamera nem érhető el. Engedélyezd a Beállítások › Safari › Kamera alatt, vagy használd a 🖼 gombot képválasztáshoz.');
    return false;
  }
}

function stopCamera() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
}

function showCamMessage(text) {
  $('#cam-msg-text').textContent = text;
  $('#cam-msg').hidden = false;
}

function grabFrame() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const s = Math.min(1, MAX_SRC / Math.max(vw, vh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(vw * s);
  canvas.height = Math.round(vh * s);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/* ------------------------------------------------------------------ */
/* Dokumentum felismerés (automatikus körbevágás)                     */
/* ------------------------------------------------------------------ */
const FULL = () => [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];

function isFull(q) {
  const f = FULL();
  return q.every((p, i) => Math.abs(p.x - f[i].x) < 0.003 && Math.abs(p.y - f[i].y) < 0.003);
}

function quadArea(q) {
  let s = 0;
  for (let i = 0; i < 4; i++) {
    const p = q[i], r = q[(i + 1) % 4];
    s += p.x * r.y - r.x * p.y;
  }
  return Math.abs(s) / 2;
}

function boxBlur(src, w, h) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = src[y * w + Math.max(0, x - 1)], b = src[y * w + x], c = src[y * w + Math.min(w - 1, x + 1)];
      tmp[y * w + x] = (a + b + c) / 3;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = tmp[Math.max(0, y - 1) * w + x], b = tmp[y * w + x], c = tmp[Math.min(h - 1, y + 1) * w + x];
      out[y * w + x] = (a + b + c) / 3;
    }
  }
  return out;
}

function otsu(gray) {
  const hist = new Float64Array(256);
  for (let i = 0; i < gray.length; i++) hist[clamp(gray[i] | 0, 0, 255)]++;
  const total = gray.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i];
  let wB = 0, sumB = 0, best = 0, threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; threshold = t; }
  }
  return threshold;
}

/**
 * Megkeresi a lapot: kis méretre skáláz, küszöböl, a legnagyobb összefüggő
 * foltból a négy szélső sarkot veszi. Null, ha nem talál használhatót.
 */
function detectQuad(src) {
  const sc = Math.min(1, 320 / Math.max(src.width, src.height));
  const w = Math.max(8, Math.round(src.width * sc));
  const h = Math.max(8, Math.round(src.height * sc));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  let gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gray[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
  gray = boxBlur(boxBlur(gray, w, h), w, h);

  const t = otsu(gray);
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = gray[i] > t ? 1 : 0;

  // Az előtér az a rész, ami kevésbé borítja a kép szélét (a lap a kép közepén van).
  let borderOn = 0, borderTotal = 0;
  const countBorder = (x, y) => { borderTotal++; borderOn += mask[y * w + x]; };
  for (let x = 0; x < w; x++) { countBorder(x, 0); countBorder(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { countBorder(0, y); countBorder(w - 1, y); }
  const fg = borderOn / borderTotal > 0.5 ? 0 : 1;

  // Legnagyobb összefüggő folt (4 szomszédos), közben a szélső pontok követése.
  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let best = null;
  for (let start = 0; start < w * h; start++) {
    if (visited[start] || mask[start] !== fg) continue;
    let sp = 0, area = 0;
    let minS = Infinity, maxS = -Infinity, minD = Infinity, maxD = -Infinity;
    let tl = null, br = null, tr = null, bl = null;
    stack[sp++] = start; visited[start] = 1;
    while (sp) {
      const p = stack[--sp];
      const x = p % w, y = (p - x) / w;
      area++;
      const s = x + y, dd = x - y;
      if (s < minS) { minS = s; tl = [x, y]; }
      if (s > maxS) { maxS = s; br = [x, y]; }
      if (dd > maxD) { maxD = dd; tr = [x, y]; }
      if (dd < minD) { minD = dd; bl = [x, y]; }
      if (x > 0 && !visited[p - 1] && mask[p - 1] === fg) { visited[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < w - 1 && !visited[p + 1] && mask[p + 1] === fg) { visited[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > 0 && !visited[p - w] && mask[p - w] === fg) { visited[p - w] = 1; stack[sp++] = p - w; }
      if (y < h - 1 && !visited[p + w] && mask[p + w] === fg) { visited[p + w] = 1; stack[sp++] = p + w; }
    }
    if (!best || area > best.area) best = { area, tl, tr, br, bl };
  }
  if (!best) return null;

  const frac = best.area / (w * h);
  if (frac < 0.1 || frac > 0.985) return null;

  const quad = [
    { x: best.tl[0] / w, y: best.tl[1] / h },
    { x: (best.tr[0] + 1) / w, y: best.tr[1] / h },
    { x: (best.br[0] + 1) / w, y: (best.br[1] + 1) / h },
    { x: best.bl[0] / w, y: (best.bl[1] + 1) / h }
  ];
  const qa = quadArea(quad);
  // A folt töltse ki a négyszöget, különben nem lap alakú.
  if (qa < 0.1 || frac / qa < 0.6) return null;
  return quad;
}

/* ------------------------------------------------------------------ */
/* Perspektíva-korrekció és kivágás                                   */
/* ------------------------------------------------------------------ */
function solveHomography(dst, srcPts) {
  // Az (u,v) kimeneti pontot az (x,y) forráspontra képező 3x3 mátrix, h8 = 1.
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = dst[i], [x, y] = srcPts[i];
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]); b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]); b.push(y);
  }
  const n = 8;
  for (let i = 0; i < n; i++) A[i].push(b[i]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    const div = A[col][col];
    if (Math.abs(div) < 1e-12) return null;
    for (let k = col; k <= n; k++) A[col][k] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col];
      if (!f) continue;
      for (let k = col; k <= n; k++) A[r][k] -= f * A[col][k];
    }
  }
  return A.map((row) => row[n]);
}

function scaledCopy(src, maxSide) {
  const s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.width * s));
  c.height = Math.max(1, Math.round(src.height * s));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

function warpQuad(src, quad) {
  if (isFull(quad)) return scaledCopy(src, MAX_OUT);

  const W = src.width, H = src.height;
  const P = quad.map((p) => [p.x * W, p.y * H]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let outW = Math.max(dist(P[0], P[1]), dist(P[3], P[2]));
  let outH = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const s = Math.min(1, MAX_OUT / Math.max(outW, outH));
  outW = Math.max(16, Math.round(outW * s));
  outH = Math.max(16, Math.round(outH * s));

  const hm = solveHomography([[0, 0], [outW, 0], [outW, outH], [0, outH]], P);
  if (!hm) return scaledCopy(src, MAX_OUT);
  const [h0, h1, h2, h3, h4, h5, h6, h7] = hm;

  const sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const out = document.createElement('canvas');
  out.width = outW; out.height = outH;
  const octx = out.getContext('2d');
  const img = octx.createImageData(outW, outH);
  const o = img.data;

  let idx = 0;
  for (let v = 0; v < outH; v++) {
    const vv = v + 0.5;
    for (let u = 0; u < outW; u++, idx += 4) {
      const uu = u + 0.5;
      const den = h6 * uu + h7 * vv + 1;
      const x = (h0 * uu + h1 * vv + h2) / den - 0.5;
      const y = (h3 * uu + h4 * vv + h5) / den - 0.5;
      const x0 = Math.floor(x), y0 = Math.floor(y);
      const fx = x - x0, fy = y - y0;
      const xa = clamp(x0, 0, W - 1), xb = clamp(x0 + 1, 0, W - 1);
      const ya = clamp(y0, 0, H - 1), yb = clamp(y0 + 1, 0, H - 1);
      const i00 = (ya * W + xa) * 4, i10 = (ya * W + xb) * 4;
      const i01 = (yb * W + xa) * 4, i11 = (yb * W + xb) * 4;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      o[idx] = sd[i00] * w00 + sd[i10] * w10 + sd[i01] * w01 + sd[i11] * w11;
      o[idx + 1] = sd[i00 + 1] * w00 + sd[i10 + 1] * w10 + sd[i01 + 1] * w01 + sd[i11 + 1] * w11;
      o[idx + 2] = sd[i00 + 2] * w00 + sd[i10 + 2] * w10 + sd[i01 + 2] * w01 + sd[i11 + 2] * w11;
      o[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Oldalak tárolása és exportálás                                     */
/* ------------------------------------------------------------------ */
const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality));

// Az oldalakat tömörített JPEG-ként tartjuk, hogy sok oldalnál se fogyjon el a memória.
async function makePage(canvas) {
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.92);
  const thumb = scaledCopy(canvas, 420).toDataURL('image/jpeg', 0.75);
  return { blob, w: canvas.width, h: canvas.height, thumb };
}

async function makePdf(pages) {
  const enc = new TextEncoder();
  const parts = [];
  const offsets = [];
  let pos = 0;
  const add = (x) => {
    const u = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(u);
    pos += u.length;
  };

  add('%PDF-1.4\n');
  add(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

  const n = pages.length;
  const objCount = 2 + 3 * n;
  offsets[1] = pos;
  add('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids = pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ');
  offsets[2] = pos;
  add(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${n} >>\nendobj\n`);

  const pw = 595.28; // A4 szélesség pontban; a magasság a kép arányát követi
  for (let i = 0; i < n; i++) {
    const p = pages[i];
    const pid = 3 + 3 * i, cid = pid + 1, iid = pid + 2;
    const ph = +(pw * p.h / p.w).toFixed(2);

    offsets[pid] = pos;
    add(`${pid} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] ` +
        `/Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>\nendobj\n`);

    const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    offsets[cid] = pos;
    add(`${cid} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`);

    const bytes = new Uint8Array(await p.blob.arrayBuffer());
    offsets[iid] = pos;
    add(`${iid} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`);
    add(bytes);
    add('\nendstream\nendobj\n');
  }

  const xrefPos = pos;
  let xref = `xref\n0 ${objCount + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= objCount; id++) xref += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
  xref += `trailer\n<< /Size ${objCount + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  add(xref);

  return new Blob(parts, { type: 'application/pdf' });
}

async function pageBlob(page, format) {
  if (format === 'jpg') return page.blob;
  const bmp = await createImageBitmap(page.blob);
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  return canvasToBlob(c, 'image/png');
}

const pad2 = (n) => String(n).padStart(2, '0');
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}`;
}

async function makeFiles(pages, format) {
  const base = 'Szkenner_' + stamp();
  if (format === 'pdf') {
    const blob = await makePdf(pages);
    return [new File([blob], base + '.pdf', { type: 'application/pdf' })];
  }
  const files = [];
  for (let i = 0; i < pages.length; i++) {
    const blob = await pageBlob(pages[i], format);
    const name = base + (pages.length > 1 ? `_${i + 1}` : '') + '.' + format;
    files.push(new File([blob], name, { type: blob.type }));
  }
  return files;
}

/* ------------------------------------------------------------------ */
/* Szkennelési folyamat                                               */
/* ------------------------------------------------------------------ */
let pages = [];          // lezárt oldalak
let original = null;     // az aktuális oldal nyers képe
let quad = FULL();       // az aktuális vágás
let cropped = null;      // az aktuális, körbevágott oldal
let busy = false;

function updateTitles() {
  const t = `${pages.length + 1}. oldal`;
  $('#scan-title').textContent = t;
  $('#review-title').textContent = t;
}

async function enterScan() {
  show('scan');
  updateTitles();
  await startCamera();
}

function startScan() {
  pages = []; original = null; cropped = null;
  quad = FULL();
  enterScan();
}

function setBusy(on) {
  busy = on;
  $('#busy').hidden = !on;
  $('#btn-shutter').disabled = on;
}

async function shoot() {
  if (busy || !cameraLive()) return;
  setBusy(true);
  await nextFrame();
  const frame = grabFrame();
  if (!frame) { setBusy(false); toast('Nem sikerült a beolvasás, próbáld újra.'); return; }
  await processImage(frame);
}

async function processImage(canvas) {
  setBusy(true);
  await nextFrame();
  try {
    original = scaledCopy(canvas, MAX_SRC);
    let found = null;
    if (settings.autoCrop) found = detectQuad(original);
    quad = found || FULL();
    cropped = warpQuad(original, quad);
    showReview();
  } catch (e) {
    console.error(e);
    toast('Hiba a feldolgozásnál, próbáld újra.');
  } finally {
    setBusy(false);
  }
}

function drawReview() {
  const view = $('#review-canvas');
  const s = Math.min(1, 1400 / Math.max(cropped.width, cropped.height));
  view.width = Math.round(cropped.width * s);
  view.height = Math.round(cropped.height * s);
  view.getContext('2d').drawImage(cropped, 0, 0, view.width, view.height);
}

function showReview() {
  updateTitles();
  drawReview();
  updateShakeHint();
  show('review');
}

// Újra: eldobja az oldalt, és ugyanazt újra beolvassa.
function rescan() {
  if (busy) return;
  original = null; cropped = null;
  enterScan();
}

// Folytatás: eltárolja az oldalt, jöhet a következő.
async function keepAndContinue() {
  if (busy || !cropped) return;
  busy = true;
  try {
    pages.push(await makePage(cropped));
  } catch (e) {
    busy = false;
    toast('Nem sikerült az oldal mentése.');
    return;
  }
  busy = false;
  original = null; cropped = null;
  enterScan();
}

// Befejezés: eltárolja az utolsó oldalt, és jön a mentés / megosztás.
async function finish() {
  if (busy || !cropped) return;
  busy = true;
  try {
    pages.push(await makePage(cropped));
  } catch (e) {
    busy = false;
    toast('Nem sikerült az oldal mentése.');
    return;
  }
  busy = false;
  stopCamera();
  openFinish();
}

function closeScan() {
  if (pages.length && !confirm('Elveted a beolvasott oldalakat?')) return;
  stopCamera();
  pages = []; original = null; cropped = null;
  show('home');
}

/* ------------------------------------------------------------------ */
/* Kézi vágás                                                         */
/* ------------------------------------------------------------------ */
let editQuad = FULL();
let dragging = -1;

function layoutCropStage() {
  const area = $('#crop-area');
  const stage = $('#crop-stage');
  const aw = area.clientWidth - 60, ah = area.clientHeight - 60;
  const scale = Math.min(aw / original.width, ah / original.height);
  stage.style.width = Math.max(50, Math.floor(original.width * scale)) + 'px';
  stage.style.height = Math.max(50, Math.floor(original.height * scale)) + 'px';
}

function renderCrop() {
  $('#crop-poly').setAttribute('points', editQuad.map((p) => `${p.x},${p.y}`).join(' '));
  document.querySelectorAll('.handle').forEach((h) => {
    const p = editQuad[+h.dataset.i];
    h.style.left = p.x * 100 + '%';
    h.style.top = p.y * 100 + '%';
  });
}

function openCrop() {
  if (!original) return;
  editQuad = quad.map((p) => ({ x: p.x, y: p.y }));
  show('crop');
  const canvas = $('#crop-canvas');
  const s = Math.min(1, 1400 / Math.max(original.width, original.height));
  canvas.width = Math.round(original.width * s);
  canvas.height = Math.round(original.height * s);
  canvas.getContext('2d').drawImage(original, 0, 0, canvas.width, canvas.height);
  layoutCropStage();
  renderCrop();
}

function setupCropHandles() {
  document.querySelectorAll('.handle').forEach((h) => {
    const i = +h.dataset.i;
    h.addEventListener('pointerdown', (e) => {
      dragging = i;
      h.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    h.addEventListener('pointermove', (e) => {
      if (dragging !== i) return;
      const r = $('#crop-stage').getBoundingClientRect();
      editQuad[i] = { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) };
      renderCrop();
    });
    const end = () => { if (dragging === i) dragging = -1; };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
  });
}

async function applyCrop() {
  quad = editQuad.map((p) => ({ x: p.x, y: p.y }));
  show('review');
  setBusy(false);
  await nextFrame();
  cropped = warpQuad(original, quad);
  showReview();
}

/* ------------------------------------------------------------------ */
/* Befejezés: mentés / megosztás                                      */
/* ------------------------------------------------------------------ */
let readyFiles = null;
let filesToken = 0;

function openFinish() {
  show('finish');
  $('#finish-sub').textContent = `${pages.length} oldal · ${FORMAT_NAMES[settings.format]}`;
  const thumbs = $('#thumbs');
  thumbs.innerHTML = '';
  pages.forEach((p, i) => {
    const wrap = document.createElement('div');
    wrap.className = 't';
    const img = document.createElement('img');
    img.src = p.thumb;
    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = i + 1;
    wrap.append(img, n);
    thumbs.append(wrap);
  });

  // A fájlt előre elkészítjük, hogy a Megosztás gomb azonnal, kattintásra működjön
  // (a böngésző csak közvetlen érintésre enged megosztani).
  readyFiles = null;
  $('#btn-save').disabled = true;
  $('#btn-share').disabled = true;
  $('#finish-status').textContent = 'Fájl készítése…';
  const token = ++filesToken;
  makeFiles(pages, settings.format).then((files) => {
    if (token !== filesToken) return;
    readyFiles = files;
    $('#btn-save').disabled = false;
    $('#btn-share').disabled = false;
    $('#finish-status').textContent = files.length > 1 ? `${files.length} kép készen áll` : 'A fájl készen áll';
  }).catch((e) => {
    console.error(e);
    if (token === filesToken) $('#finish-status').textContent = 'Nem sikerült a fájl elkészítése.';
  });
}

function backFromFinish() {
  filesToken++;
  readyFiles = null;
  if (pages.length) pages.pop();
  show('review');
  startCamera();   // hogy az Újra / Folytatás azonnal működjön
}

function leaveAfterDone() {
  filesToken++;
  readyFiles = null;
  pages = []; original = null; cropped = null;
  show('home');
}

function download(files) {
  files.forEach((file, i) => {
    setTimeout(() => {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, i * 500);
  });
}

function saveToPhone() {
  if (!readyFiles) return;
  download(readyFiles);
  toast(settings.format === 'pdf'
    ? 'Mentve a Letöltések közé (Fájlok app).'
    : 'Mentve a Letöltések közé. Ha nem látod, használd a Megosztás gombot.', 5000);
  setTimeout(leaveAfterDone, 1800);
}

function shareFiles() {
  if (!readyFiles) return;
  const data = { files: readyFiles, title: 'Szkennelés' };
  if (navigator.share && navigator.canShare && navigator.canShare(data)) {
    navigator.share(data)
      .then(leaveAfterDone)
      .catch((e) => { if (e && e.name !== 'AbortError') toast('A megosztás nem sikerült.'); });
  } else {
    toast('Ez a böngésző nem támogatja a megosztást, ezért letöltöm a fájlt.');
    download(readyFiles);
  }
}

/* ------------------------------------------------------------------ */
/* Rázás-érzékelés (= Újra gomb)                                      */
/* ------------------------------------------------------------------ */
let motionState = 'unknown';   // unknown | granted | denied | unsupported
let motionListening = false;
let lastMag = null;
let spikes = [];
let lastShake = 0;

async function enableShake() {
  if (typeof DeviceMotionEvent === 'undefined') { motionState = 'unsupported'; return; }
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      motionState = (await DeviceMotionEvent.requestPermission()) === 'granted' ? 'granted' : 'denied';
    } catch (e) { motionState = 'denied'; }
  } else {
    motionState = 'granted';
  }
  if (motionState === 'granted' && !motionListening) {
    window.addEventListener('devicemotion', onMotion);
    motionListening = true;
  }
}

function onMotion(e) {
  if (current !== 'review' || !settings.shake || busy) { lastMag = null; return; }
  const a = e.accelerationIncludingGravity;
  if (!a) return;
  const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
  if (lastMag !== null && Math.abs(mag - lastMag) > 14) {
    const now = Date.now();
    spikes = spikes.filter((t) => now - t < 800);
    spikes.push(now);
    if (spikes.length >= 3 && now - lastShake > 1500) {
      spikes = [];
      lastShake = now;
      const btn = $('#btn-retry');
      btn.classList.add('flash');
      setTimeout(() => btn.classList.remove('flash'), 500);
      rescan();
    }
  }
  lastMag = mag;
}

function shakeMessage() {
  if (!settings.shake) return '';
  if (motionState === 'denied') return 'A rázáshoz engedélyezd a mozgásérzékelőt (Beállítások › Safari › Mozgás és tájolás).';
  if (motionState === 'unsupported') return 'Ez az eszköz nem érzékeli a rázást.';
  return 'vagy rázd meg a telefont';
}

function updateShakeHint() { $('#shake-hint').textContent = shakeMessage(); }

/* ------------------------------------------------------------------ */
/* Beállítások                                                        */
/* ------------------------------------------------------------------ */
function renderSettings() {
  document.querySelectorAll('input[name=format]').forEach((r) => { r.checked = r.value === settings.format; });
  $('#set-shake').checked = settings.shake;
  $('#set-autocrop').checked = settings.autoCrop;
  $('#set-streak').checked = settings.streak;
  $('#shake-status').textContent = settings.shake && (motionState === 'denied' || motionState === 'unsupported') ? shakeMessage() : '';
}

function renderHome() {
  $('#home-format').textContent = `Mentés formátuma: ${FORMAT_NAMES[settings.format]}`;
  renderStreak();
}

function setupSettings() {
  document.querySelectorAll('input[name=format]').forEach((r) => {
    r.addEventListener('change', () => { if (r.checked) { settings.format = r.value; saveSettings(); } });
  });
  $('#set-shake').addEventListener('change', async (e) => {
    settings.shake = e.target.checked;
    saveSettings();
    if (settings.shake) await enableShake();   // az engedélykérés közvetlen érintéshez kötött
    renderSettings();
  });
  $('#set-autocrop').addEventListener('change', (e) => { settings.autoCrop = e.target.checked; saveSettings(); });
  $('#set-streak').addEventListener('change', (e) => { settings.streak = e.target.checked; saveSettings(); });
  $('#btn-settings').addEventListener('click', () => { renderSettings(); show('settings'); });
  $('#settings-done').addEventListener('click', () => { renderHome(); show('home'); });
}

/* ------------------------------------------------------------------ */
/* Képválasztás a telefonról (tartalék, ha nincs kamera)              */
/* ------------------------------------------------------------------ */
async function loadFile(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    try { bmp = await createImageBitmap(file); } catch (e2) { toast('Ezt a képet nem tudom megnyitni.'); return; }
  }
  const c = document.createElement('canvas');
  c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0);
  if (bmp.close) bmp.close();
  await processImage(c);
}

/* ------------------------------------------------------------------ */
/* Indítás                                                            */
/* ------------------------------------------------------------------ */
function init() {
  registerOpen();
  renderHome();
  setupSettings();
  setupCropHandles();

  $('#btn-start').addEventListener('click', async () => {
    if (settings.shake) await enableShake();   // engedélykérés közvetlen érintéssel
    startScan();
  });
  $('#btn-scan-close').addEventListener('click', closeScan);
  $('#btn-shutter').addEventListener('click', shoot);
  $('#btn-cam-retry').addEventListener('click', startCamera);
  $('#file-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) loadFile(f);
  });

  $('#btn-retry').addEventListener('click', rescan);
  $('#btn-continue').addEventListener('click', keepAndContinue);
  $('#btn-finish').addEventListener('click', finish);
  $('#btn-crop').addEventListener('click', openCrop);

  $('#crop-cancel').addEventListener('click', () => show('review'));
  $('#crop-done').addEventListener('click', applyCrop);
  $('#crop-auto').addEventListener('click', () => {
    const found = detectQuad(original);
    if (found) { editQuad = found; renderCrop(); } else toast('Nem találtam lapot a képen.');
  });
  $('#crop-full').addEventListener('click', () => { editQuad = FULL(); renderCrop(); });

  $('#finish-back').addEventListener('click', backFromFinish);
  $('#btn-save').addEventListener('click', saveToPhone);
  $('#btn-share').addEventListener('click', shareFiles);

  window.addEventListener('resize', () => { if (current === 'crop') { layoutCropStage(); renderCrop(); } });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    registerOpen();
    renderStreak();
    if (current === 'scan') startCamera();
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// Tesztekhez
window.Szk = { detectQuad, warpQuad, makePdf, FULL, makePage };

init();
})();
