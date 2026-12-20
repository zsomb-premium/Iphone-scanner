(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

const MAX_SRC = 3000;      // a kamerakép legnagyobb oldala feldolgozás előtt
const MAX_OUT = 2600;      // a körbevágott oldal legnagyobb oldala
const MAX_HISTORY = 10;    // ennyi korábbi dokumentumot őrzünk meg
const FORMAT_NAMES = { pdf: 'PDF', jpg: 'JPG', png: 'PNG' };

/* ------------------------------------------------------------------ */
/* Ikonok                                                             */
/* ------------------------------------------------------------------ */
const ICONS = {
  'chevron-left': '<polyline points="15 18 9 12 15 6"/>',
  'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  rotate: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  crop: '<path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"/><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  'camera-off': '<line x1="1" y1="1" x2="23" y2="23"/><path d="M21 21H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3m3-3h6l2 3h4a2 2 0 0 1 2 2v9.34m-7.72-2.06a4 4 0 1 1-5.56-5.56"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'
};

function iconSvg(name) {
  const body = ICONS[name] || '';
  if (name === 'flame') {
    return `<svg viewBox="0 0 24 24" fill="url(#flameGrad)" stroke="url(#flameGrad)" stroke-width="1" stroke-linejoin="round">${body}</svg>`;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

function hydrateIcons(root = document) {
  root.querySelectorAll('i[data-icon]').forEach((el) => {
    if (!el.firstChild) el.innerHTML = iconSvg(el.dataset.icon);
  });
}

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
  { format: 'pdf', shake: true, autoCrop: true, liveFrame: true, autoShoot: true, streak: true, history: true, lang: I18N.detect() },
  store.get('szk.settings', {})
);
I18N.setLang(settings.lang);
const t = I18N.t;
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
  const st = store.get('szk.streak', { count: 0, last: null, best: 0 });
  let days = store.get('szk.days', null);
  if (!Array.isArray(days)) {
    // Régebbi verzióból átvétel: az összefüggő sorozat napjai mind megnyitott napok voltak.
    days = [];
    if (st.last !== null) for (let d = st.last - st.count + 1; d <= st.last; d++) days.push(d);
  }

  if (st.last === null) {
    st.count = 1; st.last = today; streakIncreased = true;
  } else {
    const diff = today - st.last;
    if (diff === 1) { st.count += 1; st.last = today; streakIncreased = true; }
    else if (diff > 1) { st.count = 1; st.last = today; streakIncreased = true; }
    // diff === 0: ma már megnyitottad; diff < 0: az óra átállítva, nem bántjuk
  }
  st.best = Math.max(st.best || 0, st.count);
  if (!days.includes(today)) days.push(today);
  store.set('szk.streak', st);
  store.set('szk.days', days.slice(-400));
}

function renderStreak() {
  const st = store.get('szk.streak', { count: 1, best: 1 });
  const days = new Set(store.get('szk.days', []));
  $('#streak-card').hidden = !settings.streak;
  $('#stat-best-wrap').hidden = !settings.streak;
  $('#streak-count').textContent = st.count;
  $('#streak-sub').textContent = st.count <= 1 ? t('streak.sub1') : t('streak.sub2');
  $('#stat-best').textContent = st.best || st.count;

  const today = dayNumber();
  let html = '';
  for (let i = 6; i >= 0; i--) {
    const d = today - i;
    const on = days.has(d);
    const wd = new Date(d * 86400000).getUTCDay();
    html += `<div class="day${on ? ' on' : ''}${i === 0 ? ' today' : ''}"><span>${t('weekdays')[wd]}</span><b>${on ? `<i class="ic">${iconSvg('check')}</i>` : ''}</b></div>`;
  }
  $('#week').innerHTML = html;

  const flame = document.querySelector('.flame');
  flame.classList.remove('pop');
  if (streakIncreased) { void flame.offsetWidth; flame.classList.add('pop'); streakIncreased = false; }
}

/* ------------------------------------------------------------------ */
/* Statisztika és előzmények (IndexedDB)                              */
/* ------------------------------------------------------------------ */
const getStats = () => Object.assign({ docs: 0, pages: 0 }, store.get('szk.stats', {}));

let dbPromise = null;
function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('Nincs IndexedDB')); return; }
      const req = indexedDB.open('szkenner', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('meta', { keyPath: 'id' });
        req.result.createObjectStore('files', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
const idbReq = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });
const txDone = (tx) => new Promise((res, rej) => {
  tx.oncomplete = () => res();
  tx.onerror = () => rej(tx.error);
  tx.onabort = () => rej(tx.error);
});

const history = {
  async list() {
    const db = await openDb();
    const all = await idbReq(db.transaction('meta').objectStore('meta').getAll());
    return all.sort((a, b) => b.created - a.created);
  },
  async add(meta, files) {
    const db = await openDb();
    const tx = db.transaction(['meta', 'files'], 'readwrite');
    tx.objectStore('meta').put(meta);
    tx.objectStore('files').put({ id: meta.id, files });
    await txDone(tx);
    const list = await this.list();
    for (const old of list.slice(MAX_HISTORY)) await this.remove(old.id);
  },
  async files(id) {
    const db = await openDb();
    const rec = await idbReq(db.transaction('files').objectStore('files').get(id));
    return rec ? rec.files : null;
  },
  async remove(id) {
    const db = await openDb();
    const tx = db.transaction(['meta', 'files'], 'readwrite');
    tx.objectStore('meta').delete(id);
    tx.objectStore('files').delete(id);
    await txDone(tx);
  },
  async clear() {
    const db = await openDb();
    const tx = db.transaction(['meta', 'files'], 'readwrite');
    tx.objectStore('meta').clear();
    tx.objectStore('files').clear();
    await txDone(tx);
  }
};

// Sikeres mentés / megosztás után: statisztika és (ha be van kapcsolva) előzmény.
async function recordDocument(files, pageList, format) {
  const stats = getStats();
  stats.docs += 1;
  stats.pages += pageList.length;
  store.set('szk.stats', stats);
  if (!settings.history) return;
  try {
    await history.add(
      {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        created: Date.now(),
        pages: pageList.length,
        format,
        thumb: pageList[0].thumb,
        thumbs: pageList.slice(0, 10).map((p) => p.thumb)
      },
      files.map((f) => ({ name: f.name, type: f.type, blob: f }))
    );
  } catch (e) { console.warn('Az előzmény mentése nem sikerült', e); }
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString(I18N.locale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return new Date(ts).toLocaleString(); }
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  const mb = (bytes / 1024 / 1024).toFixed(1);
  return (I18N.getLang() === 'hu' ? mb.replace('.', ',') : mb) + ' MB';
}

async function renderHistory() {
  const list = $('#history');
  let items = [];
  try { items = settings.history ? await history.list() : []; } catch (e) { items = []; }
  list.innerHTML = '';
  $('#history-empty').hidden = items.length > 0;
  items.forEach((m) => {
    const b = document.createElement('button');
    b.className = 'hist';
    b.innerHTML =
      `<img src="${m.thumb}" alt="">` +
      `<div class="hist-text"><div class="hist-title">${formatDate(m.created)}</div>` +
      `<div class="hist-sub">${m.pages} ${t('count.pages', { n: m.pages })} · ${FORMAT_NAMES[m.format] || m.format.toUpperCase()}</div></div>` +
      `<i class="ic" data-icon="chevron-right"></i>`;
    b.addEventListener('click', () => openDoc(m.id));
    list.append(b);
  });
  hydrateIcons(list);
}

/* ------------------------------------------------------------------ */
/* Nézetek, üzenetek, megerősítő ablak                                */
/* ------------------------------------------------------------------ */
let current = 'home';
function show(name) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  current = name;
  if (name !== 'scan' && window.Live) window.Live.stop();
}

let toastTimer = null;
function toast(text, ms = 3500) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function ask({ title, text, ok = t('ok'), danger = false }) {
  return new Promise((resolve) => {
    const dlg = $('#dialog');
    $('#dlg-title').textContent = title;
    $('#dlg-text').textContent = text || '';
    const okBtn = $('#dlg-ok');
    okBtn.textContent = ok;
    okBtn.className = 'btn wide' + (danger ? ' danger' : ' primary');
    dlg.hidden = false;
    const finish = (value) => {
      dlg.hidden = true;
      okBtn.onclick = null;
      $('#dlg-cancel').onclick = null;
      dlg.onclick = null;
      resolve(value);
    };
    okBtn.onclick = () => finish(true);
    $('#dlg-cancel').onclick = () => finish(false);
    dlg.onclick = (e) => { if (e.target === dlg) finish(false); };
  });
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
    showCamMessage(t('scan.nocamApi'));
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
    showCamMessage(t('scan.nocam'));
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

async function makeFiles(pageList, format) {
  const base = t('file.base') + '_' + stamp();
  if (format === 'pdf') {
    const blob = await makePdf(pageList);
    return [new File([blob], base + '.pdf', { type: 'application/pdf' })];
  }
  const files = [];
  for (let i = 0; i < pageList.length; i++) {
    const blob = await pageBlob(pageList[i], format);
    const name = base + (pageList.length > 1 ? `_${i + 1}` : '') + '.' + format;
    files.push(new File([blob], name, { type: blob.type }));
  }
  return files;
}

/* ------------------------------------------------------------------ */
/* Közös: letöltés és megosztás                                       */
/* ------------------------------------------------------------------ */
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

// A megosztást közvetlenül az érintés kezelőjéből kell hívni (a fájlok már készen állnak).
function shareFiles(files, onShared) {
  const data = { files, title: t('share.title') };
  if (navigator.share && navigator.canShare && navigator.canShare(data)) {
    navigator.share(data)
      .then(() => onShared && onShared())
      .catch((e) => { if (e && e.name !== 'AbortError') toast(t('share.fail')); });
  } else {
    toast(t('share.unsupported'));
    download(files);
    if (onShared) onShared();
  }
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
  const title = t('page.n', { n: pages.length + 1 });
  $('#scan-title').textContent = title;
  $('#review-title').textContent = title;
  const thumb = $('#last-thumb');
  thumb.hidden = pages.length === 0;
  if (pages.length) {
    thumb.querySelector('img').src = pages[pages.length - 1].thumb;
    $('#last-badge').textContent = pages.length;
  }
}

let lastCapturedLive = null;   // az előző oldal élő kerete (új lapnál meg kell változnia a képnek)
let pendingNeedChange = null;

async function enterScan() {
  show('scan');
  updateTitles();
  $('#scan-hint').textContent = t('scan.hint');
  $('#scan-hint').classList.remove('ok', 'warn');
  const live = settings.autoCrop && settings.liveFrame && !!window.Live;
  document.querySelector('#view-scan .frame').hidden = live;
  const ok = await startCamera();
  if (ok && live && current === 'scan') {
    window.Live.start({
      video,
      canvas: $('#live-canvas'),
      chip: $('#scan-hint'),
      ring: $('#btn-shutter'),
      t,
      isBusy: () => busy,
      autoShoot: () => settings.autoShoot,
      onAutoShoot: () => shoot(),
      lastCaptured: pendingNeedChange
    });
  } else {
    $('#scan-hint').textContent = t('scan.hint');
    $('#scan-hint').classList.remove('ok', 'warn');
  }
  pendingNeedChange = null;
}

function resetSession() {
  filesToken++;
  readyFiles = null;
  pages = []; original = null; cropped = null;
  quad = FULL();
  busy = false;
  lastCapturedLive = null; pendingNeedChange = null;
}

function goHome() {
  stopCamera();
  resetSession();
  renderHome();
  show('home');
}

function startScan() {
  resetSession();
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
  if (!frame) { setBusy(false); toast(t('err.capture')); return; }
  const live = window.Live && settings.liveFrame ? window.Live.summary() : null;
  if (window.Live) window.Live.stop();
  lastCapturedLive = live ? live.quad : null;
  await processImage(frame, live);
}

/* Javaslat a kézi vágáshoz, ha a felismerés nem elég biztos */
const SUGGEST_MIN = 0.5;   // ennél gyengébb találatot nem mutatunk javaslatként
function hasSuggestion(det) { return !!(det && det.quad && det.confidence >= SUGGEST_MIN); }
function suggestionFor(det) {
  if (hasSuggestion(det)) return det.quad;
  return [{ x: 0.06, y: 0.06 }, { x: 0.94, y: 0.06 }, { x: 0.94, y: 0.94 }, { x: 0.06, y: 0.94 }];
}

/* Az élő kamerakép (több képkocka) és a végső fotó felismerésének összevetése.
 * - Ha a fotón biztosnak tűnik, de az élő kép mást mutatott: inkább kézi igazítás.
 * - Ha a fotón csak kicsit bizonytalan, de több élő képkocka pontosan ugyanott látta: vághat. */
function combineWithLive(det, live) {
  if (!det || !det.quad || !live || !window.Live) return det;
  const ref = det.edgeQuad || det.quad;
  const d = window.Live.diagDist(ref, live.quad, live.aspect || 0.75);
  det.liveDist = d; det.liveFrames = live.frames;
  if (det.level === 'high' && live.frames >= 2 && d > 0.05) {
    det.level = 'low';
    det.flags = (det.flags || []).concat('live');
  } else if (det.level === 'low' && live.frames >= 3 && d <= 0.022 && det.confidence >= 0.65 &&
             (det.flags || []).every((f) => f === 'agree' || f === 'score')) {
    det.level = 'high';
    det.upgradedByLive = true;
  }
  return det;
}

async function processImage(canvas, live) {
  setBusy(true);
  await nextFrame();
  try {
    original = scaledCopy(canvas, MAX_SRC);
    quad = FULL();
    let det = null;
    if (settings.autoCrop) {
      try { det = window.DocDetect ? window.DocDetect.detect(original) : null; } catch (e) { console.error(e); }
      det = combineWithLive(det, live);
    }
    lastDet = det && det.quad ? det : null;
    if (det && det.level === 'high' && det.quad) {
      // biztos a felismerés: automatikusan vágunk
      quad = det.quad;
      cropped = warpQuad(original, quad);
      showReview();
    } else if (settings.autoCrop) {
      // bizonytalan: inkább a kézi igazítást mutatjuk, mint hogy rosszul vágjunk
      cropped = scaledCopy(original, MAX_OUT);
      openCrop(suggestionFor(det), hasSuggestion(det) ? 'uncertain' : 'notfound');
    } else {
      cropped = warpQuad(original, quad);
      showReview();
    }
  } catch (e) {
    console.error(e);
    toast(t('err.process'));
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
  pendingNeedChange = null;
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
    toast(t('err.savePage'));
    return;
  }
  busy = false;
  original = null; cropped = null;
  pendingNeedChange = lastCapturedLive;   // ugyanazt a lapot ne fotózza le újra magától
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
    toast(t('err.savePage'));
    return;
  }
  busy = false;
  stopCamera();
  openFinish();
}

// Elvetés: minden beolvasott oldal eldobása, vissza a főoldalra.
async function discardAll() {
  const count = pages.length + (cropped ? 1 : 0);
  const ok = await ask({
    title: t('dlg.discard.title'),
    text: count > 1 ? t('dlg.discard.textN', { n: count }) : t('dlg.discard.text1'),
    ok: t('discard'),
    danger: true
  });
  if (ok) goHome();
}

// Vissza a kamerából a főoldalra.
async function leaveScan() {
  if (pages.length) {
    const ok = await ask({
      title: t('dlg.exit.title'),
      text: pages.length > 1 ? t('dlg.discard.textN', { n: pages.length }) : t('dlg.discard.text1'),
      ok: t('dlg.exit.ok'),
      danger: true
    });
    if (!ok) return;
  }
  goHome();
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
  document.querySelectorAll('.mid').forEach((h) => {
    const i = +h.dataset.e, a = editQuad[i], b = editQuad[(i + 1) % 4];
    h.style.left = (a.x + b.x) * 50 + '%';
    h.style.top = (a.y + b.y) * 50 + '%';
    // a fogantyú az él irányába fordul
    const r = $('#crop-stage').getBoundingClientRect();
    const ang = Math.atan2((b.y - a.y) * r.height, (b.x - a.x) * r.width) * 180 / Math.PI;
    h.style.setProperty('--rot', ang + 'deg');
  });
}

/* ---------- Nagyító és élre tapadás a kézi vágáshoz ---------- */
let lastDet = null;          // az utolsó felismerés (a sarkai tapadási pontok)
let cropPixels = null;       // a vágószerkesztő képének pixelei (élkereséshez)
const LOUPE = 128, LOUPE_ZOOM = 2.6;

function snapTargets() {
  const out = [];
  if (lastDet) {
    for (const q of [lastDet.edgeQuad, lastDet.quad]) if (q) q.forEach((p) => out.push(p));
  }
  return out;
}

function showLoupe(p) {
  const loupe = $('#loupe');
  const src = $('#crop-canvas');
  const stage = $('#crop-stage').getBoundingClientRect();
  const area = $('#crop-area').getBoundingClientRect();
  const lx = stage.left - area.left + p.x * stage.width;
  const ly = stage.top - area.top + p.y * stage.height;
  // az ujj fölé tesszük; ha nincs hely, alá
  const top = ly - LOUPE - 60 < 0 ? ly + 60 : ly - LOUPE - 60;
  loupe.style.left = clamp(lx - LOUPE / 2, 4, area.width - LOUPE - 4) + 'px';
  loupe.style.top = top + 'px';
  loupe.hidden = false;
  const c = loupe.querySelector('canvas');
  const dpr = window.devicePixelRatio || 1;
  if (c.width !== LOUPE * dpr) { c.width = LOUPE * dpr; c.height = LOUPE * dpr; }
  const x = c.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.fillStyle = '#000'; x.fillRect(0, 0, LOUPE, LOUPE);
  // a kép: egy stage-képpont = src.width/stage.width forráspixel
  const k = src.width / stage.width;
  const sw = (LOUPE / LOUPE_ZOOM) * k;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, p.x * src.width - sw / 2, p.y * src.height - sw / 2, sw, sw, 0, 0, LOUPE, LOUPE);
  // a keret élei a nagyítóban
  const toL = (q) => [(q.x - p.x) * src.width / sw * LOUPE + LOUPE / 2, (q.y - p.y) * src.height / sw * LOUPE + LOUPE / 2];
  x.strokeStyle = 'rgba(59,130,246,.95)'; x.lineWidth = 2;
  x.beginPath();
  editQuad.forEach((q, i) => { const [a, b] = toL(q); i ? x.lineTo(a, b) : x.moveTo(a, b); });
  x.closePath(); x.stroke();
  // célkereszt
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1;
  x.beginPath(); x.moveTo(LOUPE / 2 - 9, LOUPE / 2); x.lineTo(LOUPE / 2 + 9, LOUPE / 2);
  x.moveTo(LOUPE / 2, LOUPE / 2 - 9); x.lineTo(LOUPE / 2, LOUPE / 2 + 9); x.stroke();
}

function hideLoupe() { $('#loupe').hidden = true; }

// húzás közben: mágneses tapadás a felismert sarkokra (kis távolságon belül)
function magnet(p) {
  const r = $('#crop-stage').getBoundingClientRect();
  let best = null, bd = 16;   // képernyő-pont
  for (const q of snapTargets()) {
    const d = Math.hypot((q.x - p.x) * r.width, (q.y - p.y) * r.height);
    if (d < bd) { bd = d; best = q; }
  }
  return best ? { x: best.x, y: best.y, snapped: true } : p;
}

// elengedéskor: a sarkot a kép valódi éleihez igazítjuk (ha van ott egyértelmű él)
function snapCornerToEdges(i) {
  const G = window.DocDetect && window.DocDetect.geom;
  if (!G || !cropPixels) return;
  const { data, w, h } = cropPixels;
  try {
    const q = editQuad.map((p) => [p.x * (w - 1), p.y * (h - 1)]);
    const cw = G.ensureClockwise(q);
    const sw = $('#crop-stage').getBoundingClientRect().width || w;
    const reach = Math.max(5, Math.round(11 * w / sw));   // kb. 11 képernyőpontnyi sávban keres
    const fin = G.refineEdges(G.makeSampler(data, w, h, 4), w, h, cw, reach);
    if (!fin) return;
    const grown = G.growQuad(fin, 1.2 * Math.max(w, h) / 640);
    // a húzott sarok párja a finomított négyszögben (a legközelebbi sarok)
    const cur = q[i];
    let bj = 0, bd = Infinity;
    grown.forEach((g, j) => { const d = Math.hypot(g[0] - cur[0], g[1] - cur[1]); if (d < bd) { bd = d; bj = j; } });
    if (bd > reach * 2.2) return;
    editQuad[i] = { x: clamp(grown[bj][0] / (w - 1), 0, 1), y: clamp(grown[bj][1] / (h - 1), 0, 1) };
  } catch (e) { /* marad, ahova húzta */ }
}

let cropHintKind = 'normal';

function setCropHint(kind) {
  const el = $('#crop-hint');
  cropHintKind = ['uncertain', 'notfound'].includes(kind) ? kind : 'normal';
  el.textContent = t('crop.hint.' + cropHintKind);
  el.classList.toggle('warn', kind === 'uncertain' || kind === 'notfound');
}

function openCrop(initial, hint) {
  if (!original) return;
  editQuad = (initial || quad).map((p) => ({ x: p.x, y: p.y }));
  setCropHint(hint);
  show('crop');
  const canvas = $('#crop-canvas');
  const s = Math.min(1, 1400 / Math.max(original.width, original.height));
  canvas.width = Math.round(original.width * s);
  canvas.height = Math.round(original.height * s);
  const cx = canvas.getContext('2d', { willReadFrequently: true });
  cx.drawImage(original, 0, 0, canvas.width, canvas.height);
  try { cropPixels = { data: cx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height }; }
  catch (e) { cropPixels = null; }
  hideLoupe();
  layoutCropStage();
  renderCrop();
}

function setupCropHandles() {
  document.querySelectorAll('.handle').forEach((h) => {
    const i = +h.dataset.i;
    let grab = null, moved = false;
    h.addEventListener('pointerdown', (e) => {
      dragging = i;
      moved = false;
      h.setPointerCapture(e.pointerId);
      const r = $('#crop-stage').getBoundingClientRect();
      // az ujj és a sarok közti eltolás megmarad (nem ugrik a sarok az ujj alá)
      grab = { dx: editQuad[i].x - (e.clientX - r.left) / r.width, dy: editQuad[i].y - (e.clientY - r.top) / r.height };
      h.classList.add('active');
      showLoupe(editQuad[i]);
      e.preventDefault();
    });
    h.addEventListener('pointermove', (e) => {
      if (dragging !== i) return;
      const r = $('#crop-stage').getBoundingClientRect();
      const p = { x: clamp((e.clientX - r.left) / r.width + grab.dx, 0, 1), y: clamp((e.clientY - r.top) / r.height + grab.dy, 0, 1) };
      const m = magnet(p);
      editQuad[i] = { x: m.x, y: m.y };
      h.classList.toggle('snapped', !!m.snapped);
      moved = true;
      renderCrop();
      showLoupe(editQuad[i]);
    });
    const end = () => {
      if (dragging !== i) return;
      dragging = -1;
      h.classList.remove('active', 'snapped');
      hideLoupe();
      if (moved && settings.autoCrop) { snapCornerToEdges(i); renderCrop(); }
    };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
  });

  // élközépi fogantyúk: a teljes élt tolják el, merőlegesen
  document.querySelectorAll('.mid').forEach((h) => {
    const e0 = +h.dataset.e;
    let start = null;
    h.addEventListener('pointerdown', (e) => {
      h.setPointerCapture(e.pointerId);
      start = { x: e.clientX, y: e.clientY, a: { ...editQuad[e0] }, b: { ...editQuad[(e0 + 1) % 4] } };
      h.classList.add('active');
      e.preventDefault();
    });
    h.addEventListener('pointermove', (e) => {
      if (!start) return;
      const r = $('#crop-stage').getBoundingClientRect();
      const ax = start.a.x * r.width, ay = start.a.y * r.height, bx = start.b.x * r.width, by = start.b.y * r.height;
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len, ny = (bx - ax) / len;
      const d = (e.clientX - start.x) * nx + (e.clientY - start.y) * ny;
      const mv = (p) => ({ x: clamp(p.x + nx * d / r.width, 0, 1), y: clamp(p.y + ny * d / r.height, 0, 1) });
      editQuad[e0] = mv(start.a);
      editQuad[(e0 + 1) % 4] = mv(start.b);
      renderCrop();
    });
    const end = () => { start = null; h.classList.remove('active'); };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
  });
}

async function applyCrop() {
  quad = editQuad.map((p) => ({ x: p.x, y: p.y }));
  show('review');
  await nextFrame();
  cropped = warpQuad(original, quad);
  showReview();
}

/* ------------------------------------------------------------------ */
/* Befejezés: mentés / megosztás                                      */
/* ------------------------------------------------------------------ */
let readyFiles = null;
let filesToken = 0;

function fillThumbs(container, thumbs) {
  container.innerHTML = '';
  thumbs.forEach((src, i) => {
    const wrap = document.createElement('div');
    wrap.className = 't';
    const img = document.createElement('img');
    img.src = src;
    const n = document.createElement('span');
    n.className = 'n';
    n.textContent = i + 1;
    wrap.append(img, n);
    container.append(wrap);
  });
}

function openFinish() {
  show('finish');
  const format = settings.format;
  const sub = `${pages.length} ${t('count.pages', { n: pages.length })} · ${FORMAT_NAMES[format]}`;
  $('#finish-sub').textContent = sub;
  fillThumbs($('#thumbs'), pages.map((p) => p.thumb));

  // A fájlt előre elkészítjük, hogy a Megosztás gomb azonnal, kattintásra működjön
  // (a böngésző csak közvetlen érintésre enged megosztani).
  readyFiles = null;
  $('#btn-save').disabled = true;
  $('#btn-share').disabled = true;
  $('#finish-status').textContent = t('finish.preparing');
  const token = ++filesToken;
  const snapshot = pages.slice();
  makeFiles(snapshot, format).then((files) => {
    if (token !== filesToken) return;
    readyFiles = files;
    const size = files.reduce((n, f) => n + f.size, 0);
    $('#finish-sub').textContent = `${sub} · ${formatSize(size)}`;
    $('#btn-save').disabled = false;
    $('#btn-share').disabled = false;
    $('#finish-status').textContent = files.length > 1 ? t('finish.readyN', { n: files.length }) : t('finish.ready1');
  }).catch((e) => {
    console.error(e);
    if (token === filesToken) $('#finish-status').textContent = t('finish.fail');
  });
}

function backFromFinish() {
  filesToken++;
  readyFiles = null;
  if (pages.length) pages.pop();
  show('review');
  startCamera();   // hogy az Újra / Folytatás azonnal működjön
  updateTitles();
}

function completeFinish() {
  const files = readyFiles;
  const list = pages.slice();
  const format = settings.format;
  const saved = recordDocument(files, list, format);
  goHome();
  // Az előzmény mentése után frissítjük a főoldalt, hogy az új elem is megjelenjen.
  saved.then(() => { if (current === 'home') renderHome(); });
}

function saveToPhone() {
  if (!readyFiles) return;
  download(readyFiles);
  toast(settings.format === 'pdf' ? t('saved.pdf') : t('saved.other'), 5000);
  completeFinish();
}

function shareFinished() {
  if (!readyFiles) return;
  shareFiles(readyFiles, completeFinish);
}

/* ------------------------------------------------------------------ */
/* Korábbi dokumentum megnyitása                                      */
/* ------------------------------------------------------------------ */
let docMeta = null;
let docFiles = null;
let docToken = 0;

async function openDoc(id) {
  let meta = null;
  try { meta = (await history.list()).find((m) => m.id === id); } catch (e) { /* alább kezeljük */ }
  if (!meta) { toast(t('doc.gone')); renderHistory(); return; }

  docMeta = meta;
  docFiles = null;
  const token = ++docToken;
  show('doc');
  $('#doc-title').textContent = formatDate(meta.created);
  $('#doc-sub').textContent = `${meta.pages} ${t('count.pages', { n: meta.pages })} · ${FORMAT_NAMES[meta.format] || meta.format.toUpperCase()}`;
  fillThumbs($('#doc-thumbs'), meta.thumbs || [meta.thumb]);
  $('#doc-save').disabled = true;
  $('#doc-share').disabled = true;

  try {
    const recs = await history.files(id);
    if (token !== docToken) return;
    if (!recs) throw new Error('hiányzó fájl');
    docFiles = recs.map((r) => new File([r.blob], r.name, { type: r.type }));
    const size = docFiles.reduce((n, f) => n + f.size, 0);
    $('#doc-sub').textContent += ` · ${formatSize(size)}`;
    $('#doc-save').disabled = false;
    $('#doc-share').disabled = false;
  } catch (e) {
    if (token === docToken) toast(t('doc.loadfail'));
  }
}

async function deleteDoc() {
  if (!docMeta) return;
  const ok = await ask({
    title: t('dlg.deleteDoc.title'),
    text: t('dlg.deleteDoc.text'),
    ok: t('delete'),
    danger: true
  });
  if (!ok) return;
  try { await history.remove(docMeta.id); } catch (e) { /* nem baj */ }
  docMeta = null; docFiles = null; docToken++;
  renderHome();
  show('home');
}

function leaveDoc() {
  docToken++;
  renderHome();
  show('home');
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
  if (motionState === 'denied') return t('shake.denied');
  if (motionState === 'unsupported') return t('shake.unsupported');
  return t('shake.hint');
}

function updateShakeHint() { $('#shake-hint').textContent = shakeMessage(); }

/* ------------------------------------------------------------------ */
/* Főoldal és beállítások                                             */
/* ------------------------------------------------------------------ */
function renderFormat() {
  document.querySelectorAll('#home-format button').forEach((b) => {
    const on = b.dataset.format === settings.format;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  document.querySelectorAll('input[name=format]').forEach((r) => { r.checked = r.value === settings.format; });
}

function renderHome() {
  const stats = getStats();
  $('#stat-docs').textContent = stats.docs;
  $('#stat-pages').textContent = stats.pages;
  $('#stat-docs').nextElementSibling.textContent = t('home.stat.docs', { n: stats.docs });
  $('#stat-pages').nextElementSibling.textContent = t('home.stat.pages', { n: stats.pages });
  renderFormat();
  renderStreak();
  renderHistory();
}

function renderLang() {
  document.querySelectorAll('#lang-seg button').forEach((b) => {
    const on = b.dataset.lang === I18N.getLang();
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}

function setLanguage(lang) {
  settings.lang = lang;
  saveSettings();
  I18N.setLang(lang);
  hydrateIcons();
  renderSettings();
}

function renderSettings() {
  renderLang();
  renderFormat();
  $('#set-shake').checked = settings.shake;
  $('#set-autocrop').checked = settings.autoCrop;
  $('#set-live').checked = settings.liveFrame;
  $('#set-autoshoot').checked = settings.autoShoot;
  $('#set-live').disabled = !settings.autoCrop;
  $('#set-autoshoot').disabled = !settings.autoCrop || !settings.liveFrame;
  $('#set-streak').checked = settings.streak;
  $('#set-history').checked = settings.history;
  $('#shake-status').textContent = settings.shake && (motionState === 'denied' || motionState === 'unsupported') ? shakeMessage() : '';
}

function setFormat(value) {
  settings.format = value;
  saveSettings();
  renderFormat();
}

function setupHome() {
  document.querySelectorAll('#home-format button').forEach((b) => {
    b.addEventListener('click', () => setFormat(b.dataset.format));
  });
  $('#btn-settings').addEventListener('click', () => { renderSettings(); show('settings'); });
  $('#btn-start').addEventListener('click', async () => {
    if (settings.shake) await enableShake();   // engedélykérés közvetlen érintéssel
    startScan();
  });
}

function setupSettings() {
  document.querySelectorAll('#lang-seg button').forEach((b) => {
    b.addEventListener('click', () => setLanguage(b.dataset.lang));
  });
  document.querySelectorAll('input[name=format]').forEach((r) => {
    r.addEventListener('change', () => { if (r.checked) setFormat(r.value); });
  });
  $('#set-shake').addEventListener('change', async (e) => {
    settings.shake = e.target.checked;
    saveSettings();
    if (settings.shake) await enableShake();   // az engedélykérés közvetlen érintéshez kötött
    renderSettings();
  });
  $('#set-autocrop').addEventListener('change', (e) => { settings.autoCrop = e.target.checked; saveSettings(); renderSettings(); });
  $('#set-live').addEventListener('change', (e) => { settings.liveFrame = e.target.checked; saveSettings(); renderSettings(); });
  $('#set-autoshoot').addEventListener('change', (e) => { settings.autoShoot = e.target.checked; saveSettings(); });
  $('#set-streak').addEventListener('change', (e) => { settings.streak = e.target.checked; saveSettings(); });
  $('#set-history').addEventListener('change', (e) => { settings.history = e.target.checked; saveSettings(); });
  $('#btn-clear-history').addEventListener('click', async () => {
    const ok = await ask({
      title: t('dlg.clear.title'),
      text: t('dlg.clear.text'),
      ok: t('delete'),
      danger: true
    });
    if (!ok) return;
    try { await history.clear(); } catch (e) { /* nem baj */ }
    toast(t('dlg.clear.done'));
  });
  $('#settings-back').addEventListener('click', () => { renderHome(); show('home'); });
}

/* ------------------------------------------------------------------ */
/* Képválasztás a telefonról (tartalék, ha nincs kamera)              */
/* ------------------------------------------------------------------ */
async function loadFile(file) {
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (e) {
    try { bmp = await createImageBitmap(file); } catch (e2) { toast(t('err.open')); return; }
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
  hydrateIcons();
  registerOpen();
  setupHome();
  setupSettings();
  setupCropHandles();
  renderHome();

  // Kamera
  $('#btn-scan-back').addEventListener('click', leaveScan);
  $('#btn-shutter').addEventListener('click', shoot);
  $('#btn-cam-retry').addEventListener('click', startCamera);
  $('#file-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (f) loadFile(f);
  });

  // Előnézet
  $('#btn-retry').addEventListener('click', rescan);
  $('#btn-continue').addEventListener('click', keepAndContinue);
  $('#btn-finish').addEventListener('click', finish);
  $('#btn-crop').addEventListener('click', () => openCrop());
  $('#btn-discard').addEventListener('click', discardAll);

  // Vágás
  $('#crop-cancel').addEventListener('click', showReview);
  $('#crop-done').addEventListener('click', applyCrop);
  $('#crop-auto').addEventListener('click', async () => {
    const btn = $('#crop-auto');
    btn.disabled = true;
    await nextFrame();
    try {
      const det = window.DocDetect ? window.DocDetect.detect(original) : null;
      if (det && det.quad) {
        lastDet = det;
        editQuad = det.quad;
        renderCrop();
        setCropHint(det.level === 'high' ? 'normal' : 'uncertain');
      } else {
        toast(t('crop.nopage'));
      }
    } catch (e) {
      console.error(e);
      toast(t('crop.error'));
    } finally {
      btn.disabled = false;
    }
  });
  $('#crop-full').addEventListener('click', () => { editQuad = FULL(); renderCrop(); });

  // Befejezés
  $('#finish-back').addEventListener('click', backFromFinish);
  $('#finish-discard').addEventListener('click', discardAll);
  $('#btn-save').addEventListener('click', saveToPhone);
  $('#btn-share').addEventListener('click', shareFinished);

  // Korábbi dokumentum
  $('#doc-back').addEventListener('click', leaveDoc);
  $('#doc-delete').addEventListener('click', deleteDoc);
  $('#doc-save').addEventListener('click', () => {
    if (!docFiles) return;
    download(docFiles);
    toast(t('saved.short'), 4000);
  });
  $('#doc-share').addEventListener('click', () => { if (docFiles) shareFiles(docFiles); });

  window.addEventListener('resize', () => { if (current === 'crop') { layoutCropStage(); renderCrop(); } });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    registerOpen();
    if (current === 'home') renderHome();
    if (current === 'scan') startCamera();
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// Tesztekhez
window.Szk = { warpQuad, makePdf, FULL, makePage };

init();
})();
