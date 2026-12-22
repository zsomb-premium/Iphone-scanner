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
  'rotate-cw': '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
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
const LOOKS = ['color', 'gray', 'bw', 'original'];
const DEFAULTS = {
  format: 'pdf', lang: I18N.detect(), look: 'color',
  // kamera
  liveFrame: true, autoShoot: true, gallery: true, shake: true,
  // vágás és kép
  autoCrop: true, manualCrop: true, loupe: true, enhance: true,
  // oldalak és mentés
  organize: true, naming: true, draft: true, history: true,
  // főoldal
  streak: true, stats: true
};

// A tárolt beállításokból csak az ismert, helyes típusú értékeket vesszük át.
function loadSettings() {
  const raw = store.get('szk.settings', null) || {};
  const out = { ...DEFAULTS };
  for (const k of Object.keys(DEFAULTS)) if (typeof raw[k] === typeof DEFAULTS[k]) out[k] = raw[k];
  if (!Object.prototype.hasOwnProperty.call(FORMAT_NAMES, out.format)) out.format = DEFAULTS.format;
  if (!LOOKS.includes(out.look)) out.look = DEFAULTS.look;
  if (!I18N.languages.includes(out.lang)) out.lang = DEFAULTS.lang;
  return out;
}
const settings = loadSettings();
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
  if (!settings.streak) return;           // kikapcsolva semmit nem jegyez fel
  const today = dayNumber();
  const st = store.get('szk.streak', { count: 0, last: null, best: 0 });
  let days = store.get('szk.days', null);
  if (!Array.isArray(days)) {
    // Régebbi verzióból átvétel: az összefüggő sorozat napjai mind megnyitott napok voltak.
    days = [];
    if (st.last !== null) for (let d = st.last - Math.min(st.count, 400) + 1; d <= st.last; d++) days.push(d);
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
      const req = indexedDB.open('szkenner', 2);
      // Ha a tárhely nem válaszol (vagy egy másik lapon még a régi verzió fut), nem várunk rá örökké.
      let late = false;
      const giveUp = () => { late = true; reject(new Error('A tárhely nem válaszol')); };
      const timer = setTimeout(giveUp, 4000);
      req.onblocked = giveUp;
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of ['meta', 'files', 'draft']) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        clearTimeout(timer);
        if (late) { db.close(); return; }
        db.onversionchange = () => { db.close(); dbPromise = null; };   // másik lapon újabb verzió nyílt
        resolve(db);
      };
      req.onerror = () => { clearTimeout(timer); reject(req.error); };
    });
    dbPromise.catch(() => { dbPromise = null; });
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
async function recordDocument(files, pageList, format, name) {
  if (settings.stats) {
    const stats = getStats();
    stats.docs += 1;
    stats.pages += pageList.length;
    store.set('szk.stats', stats);
  }
  if (!settings.history) return;
  try {
    // nyers bájtként tároljuk: a Blob tárolása a Safariban nem megbízható (privát módban nem is működik)
    const stored = [];
    for (const f of files) stored.push({ name: f.name, type: f.type, data: await f.arrayBuffer() });
    await history.add(
      {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        created: Date.now(),
        pages: pageList.length,
        format,
        name: name || '',
        thumb: pageList[0].thumb,
        thumbs: pageList.slice(0, 10).map((p) => p.thumb)
      },
      stored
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

// Elem létrehozása szöveggel (HTML-beszúrás nélkül: a felhasználói név sosem kerülhet HTML-ként a lapra).
function make(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function makeIcon(name) {
  const i = make('i', 'ic');
  i.dataset.icon = name;
  i.innerHTML = iconSvg(name);
  return i;
}
function makeThumb(src) {
  const img = make('img');
  img.alt = '';
  if (typeof src === 'string' && src.startsWith('data:image/')) img.src = src;
  return img;
}
const pagesText = (n) => `${n} ${t('count.pages', { n })}`;
const formatName = (f) => FORMAT_NAMES[f] || String(f).toUpperCase();

let historyToken = 0;
async function renderHistory() {
  const list = $('#history');
  const token = ++historyToken;
  let items = [];
  try { items = settings.history ? await history.list() : []; } catch (e) { items = []; }
  if (token !== historyToken) return;
  list.textContent = '';
  $('#history-title').hidden = !settings.history;
  $('#history-empty').hidden = !settings.history || items.length > 0;
  items.forEach((m) => {
    const b = make('button', 'hist');
    const text = make('div', 'hist-text');
    text.append(
      make('div', 'hist-title', m.name || formatDate(m.created)),
      make('div', 'hist-sub', `${m.name ? formatDate(m.created) + ' · ' : ''}${pagesText(m.pages)} · ${formatName(m.format)}`)
    );
    b.append(makeThumb(m.thumb), text, makeIcon('chevron-right'));
    b.addEventListener('click', () => openDoc(m.id));
    list.append(b);
  });
}

/* ------------------------------------------------------------------ */
/* Félbehagyott szkennelés: minden elfogadott oldal azonnal a telefonra */
/* kerül, így akkor sem vész el, ha közben bezárul az app.             */
/* ------------------------------------------------------------------ */
const DRAFT_DAYS = 7;          // ennyi nap után magától törlődik
const draft = {
  queue: Promise.resolve(),
  warned: false,
  closing: false,

  // sorban hajtjuk végre, hogy a lépések ne előzzék meg egymást
  run(job) {
    const p = this.queue.then(job);
    this.queue = p.catch((e) => {
      console.warn('A félbehagyott szkennelés mentése nem sikerült', e);
      if (!this.warned) { this.warned = true; toast(t('draft.fail'), 5000); }
    });
    return p;
  },

  // egy oldal és a sorrend mentése (page nélkül csak a sorrend és a név)
  save(page) {
    if (!settings.draft) return;
    const rec = page && { id: 'p:' + page.id, w: page.w, h: page.h, rot: page.rot, look: page.look, thumb0: page.thumb0 };
    const head = { id: 'session', created: session.created, updated: Date.now(), name: session.name, order: pages.map((p) => p.id), thumb: pages[0] ? pages[0].thumb : '' };
    return this.run(async () => {
      if (rec) rec.data = await page.blob.arrayBuffer();
      const db = await openDb();
      const tx = db.transaction('draft', 'readwrite'), st = tx.objectStore('draft');
      if (rec) st.put(rec);
      st.put(head);
      await txDone(tx);
    }).catch(() => {});
  },

  drop(id) {
    if (!settings.draft) return;
    this.run(async () => {
      const db = await openDb();
      const tx = db.transaction('draft', 'readwrite');
      tx.objectStore('draft').delete('p:' + id);
      await txDone(tx);
    }).catch(() => {});
    this.save();
  },

  clear() {
    return this.run(async () => {
      const db = await openDb();
      const tx = db.transaction('draft', 'readwrite');
      tx.objectStore('draft').clear();
      await txDone(tx);
    }).catch(() => {});
  },

  // egy elkészült dokumentum piszkozatának törlése (az időközben elkezdett új szkennelést nem bántja)
  forget(created, ids) {
    return this.run(async () => {
      const db = await openDb();
      const tx = db.transaction('draft', 'readwrite'), st = tx.objectStore('draft');
      const done = txDone(tx);
      for (const id of ids) st.delete('p:' + id);
      const head = await idbReq(st.get('session'));
      if (head && head.created === created) st.delete('session');
      await done;
    }).catch(() => {});
  },

  // van-e folytatható szkennelés? (a lejárt, üres vagy gazdátlan piszkozatot törli)
  async peek() {
    if (this.closing) return null;
    try {
      await this.queue;
      const db = await openDb();
      const st = db.transaction('draft').objectStore('draft');
      const [head, count] = await Promise.all([idbReq(st.get('session')), idbReq(st.count())]);
      if (!head) { if (count) await this.clear(); return null; }
      const old = Date.now() - head.updated > DRAFT_DAYS * 86400000;
      if (!settings.draft || old || !Array.isArray(head.order) || !head.order.length) { await this.clear(); return null; }
      return head;
    } catch (e) { return null; }
  },

  async load() {
    const head = await this.peek();
    if (!head) return null;
    const db = await openDb();
    const list = [];
    for (const id of head.order) {
      const r = await idbReq(db.transaction('draft').objectStore('draft').get('p:' + id));
      if (!r || !r.data) continue;
      const blob = new Blob([r.data], { type: 'image/jpeg' });
      const page = { id, blob, w: r.w, h: r.h, rot: r.rot || 0, look: r.look || 'original', thumb0: r.thumb0 };
      page.thumb = await turnedThumb(page);
      list.push(page);
    }
    return list.length ? { created: head.created, name: head.name || '', pages: list } : null;
  }
};

async function renderDraftCard() {
  const card = $('#draft-card');
  const head = settings.draft ? await draft.peek() : null;
  card.hidden = !head;
  if (!head) return;
  const box = $('#draft-thumb');
  box.textContent = '';
  box.append(makeThumb(head.thumb));
  $('#draft-sub').textContent = `${pagesText(head.order.length)} · ${formatDate(head.updated)}`;
}

/* ------------------------------------------------------------------ */
/* Nézetek, üzenetek, megerősítő ablak                                */
/* ------------------------------------------------------------------ */
let current = 'home';
function show(name) {
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  current = name;
  if (name !== 'scan' && window.Live) window.Live.stop();
  syncMotion();
}

let toastTimer = null;
function toast(text, ms = 3500) {
  const el = $('#toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* Választóablak. A gombok: { value, label, kind }; a Mégse mindig ott van (null-t ad vissza). */
function choose({ title, text, buttons, cancel }) {
  return new Promise((resolve) => {
    const dlg = $('#dialog'), box = $('#dlg-buttons'), no = $('#dlg-cancel');
    $('#dlg-title').textContent = title;
    $('#dlg-text').textContent = text || '';
    box.textContent = '';
    const finish = (value) => {
      dlg.hidden = true;
      box.textContent = '';
      no.onclick = null; dlg.onclick = null;
      resolve(value);
    };
    buttons.forEach((b, i) => {
      const e = make('button', 'btn wide ' + (b.kind || 'primary'), b.label);
      if (i === 0) e.id = 'dlg-ok';
      e.onclick = () => finish(b.value);
      box.append(e);
    });
    no.textContent = cancel || t('cancel');
    no.onclick = () => finish(null);
    dlg.onclick = (e) => { if (e.target === dlg) finish(null); };
    dlg.hidden = false;
  });
}

async function ask({ title, text, ok = t('ok'), danger = false, cancel }) {
  return (await choose({ title, text, cancel, buttons: [{ value: true, label: ok, kind: danger ? 'danger' : 'primary' }] })) === true;
}

/* ------------------------------------------------------------------ */
/* Kamera                                                             */
/* ------------------------------------------------------------------ */
const video = $('#video');
let stream = null;
let camPending = null;       // folyamatban lévő kameraindítás (vagy engedélykérés)
let camWorked = false;       // sikerült-e legutóbb: csak ekkor indítjuk újra magunktól

const cameraLive = () => stream && stream.getVideoTracks().some((t) => t.readyState === 'live');

async function startCamera() {
  $('#cam-msg').hidden = true;
  if (cameraLive()) {
    if (video.srcObject !== stream) video.srcObject = stream;
    video.play().catch(() => {});
    return true;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showCamMessage(t(settings.gallery ? 'scan.nocamApi' : 'scan.nocamApi.short'));
    return false;
  }
  const mine = camPending || (camPending = navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
    audio: false
  }));
  try {
    const got = await mine;
    if (camPending !== mine && stream !== got) {
      // közben kiléptél: a kamera nem maradhat bekapcsolva
      got.getTracks().forEach((t) => t.stop());
      return false;
    }
    camPending = null;
    camWorked = true;
    stream = got;
    if (video.srcObject !== stream) video.srcObject = stream;
    await video.play().catch(() => {});
    return true;
  } catch (e) {
    if (camPending !== mine) return false;
    camPending = null;
    camWorked = false;
    stream = null;
    const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
    const why = !denied ? 'scan.nocam.busy' : ANDROID ? 'scan.nocam.android' : 'scan.nocam';
    showCamMessage(t(why) + (settings.gallery ? ' ' + t('scan.nocam.gallery') : ''));
    return false;
  }
}

function stopCamera() {
  camPending = null;         // a még folyamatban lévő indítás eredményét is kikapcsoljuk
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
}

// Android: a háttérben ne maradjon bekapcsolva (az iPhone ezt magától intézi).
function pauseCamera() {
  if (!ANDROID) return;
  if (!camPending) { stopCamera(); return; }
  // az engedélykérő ablak is "háttérnek" látszik: ilyenkor megvárjuk az eredményt
  camPending.then(() => setTimeout(() => { if (document.hidden) stopCamera(); }, 1500), () => {});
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

/* A lap valódi magasság / szélesség aránya. Ferdén fotózva a távolabbi rész rövidebbnek látszik; a
 * perspektívából és a telefonkamerák jellemző látószögéből kiszámolható, mekkora volt valójában. */
function pageRatio(P, W, H, fallback) {
  const hm = solveHomography([[0, 0], [1, 0], [1, 1], [0, 1]], P.map((p) => [p[0] - W / 2, p[1] - H / 2]));
  if (!hm) return fallback;
  const f = 0.66 * Math.hypot(W, H);
  const across = Math.hypot(hm[0] / f, hm[3] / f, hm[6]), down = Math.hypot(hm[1] / f, hm[4] / f, hm[7]);
  let r = down / across;
  if (!isFinite(r) || r / fallback > 2 || r / fallback < 0.5) return fallback;
  // a szabványos lapméretekhez (A4 / A5, Letter, kártya) igazítjuk, ha nagyon közel van
  for (const [std, tol] of [[Math.SQRT2, 0.03], [11 / 8.5, 0.018], [1.5858, 0.02]]) {
    if (Math.abs(r / std - 1) < tol) r = std;
    if (Math.abs(r * std - 1) < tol) r = 1 / std;
  }
  return r;
}

function warpQuad(src, quad) {
  if (isFull(quad)) return scaledCopy(src, MAX_OUT);

  const W = src.width, H = src.height;
  const P = quad.map((p) => [p.x * W, p.y * H]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let outW = Math.max(dist(P[0], P[1]), dist(P[3], P[2]));
  let outH = Math.max(dist(P[0], P[3]), dist(P[1], P[2]));
  const ratio = pageRatio(P, W, H, outH / outW);
  if (outH / outW < ratio) outH = outW * ratio; else outW = outH / ratio;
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

/* A képfájlban csak maga a kép marad: minden kísérő adatot (Exif, helyadat, megjegyzés, színprofil) kihagyunk.
 * Ismeretlen felépítésnél inkább hibát jelzünk, mint hogy ellenőrizetlen adat kerüljön a dokumentumba. */
const PNG_KEEP = ['IHDR', 'PLTE', 'tRNS', 'sRGB', 'gAMA', 'IDAT', 'IEND'];
async function stripImage(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), keep = [];
  let p = 0;
  const take = (n) => { keep.push(b.subarray(p, p + n)); p += n; };
  if (b[0] === 0xff && b[1] === 0xd8) {
    take(2);
    while (p + 4 <= b.length && b[p] === 0xff) {
      const m = b[p + 1];
      if (m === 0xff) { p++; continue; }                                   // kitöltő bájt
      if (m === 0xda) { take(b.length - p); return new Blob(keep, { type: 'image/jpeg' }); }
      const n = 2 + ((b[p + 2] << 8) | b[p + 3]);
      if ((m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe) p += n; else take(n);
    }
  } else if (b[0] === 0x89 && b[1] === 0x50) {
    take(8);
    while (p + 12 <= b.length) {
      const n = 12 + (((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0);
      const type = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
      if (PNG_KEEP.includes(type)) take(n); else p += n;
      if (type === 'IEND') return new Blob(keep, { type: 'image/png' });
    }
  }
  throw new Error('ismeretlen képformátum');
}

// A vászon memóriáját azonnal elengedjük (az iPhone kevés vászonmemóriát ad, és lassan takarít).
function freeCanvas(c) { if (c) { c.width = 0; c.height = 0; } }

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Az oldalakat tömörített JPEG-ként tartjuk, hogy sok oldalnál se fogyjon el a memória.
// A forgatást csak megjegyezzük (rot), így a kép minősége forgatáskor nem romlik.
async function makePage(canvas, look) {
  const blob = await stripImage(await canvasToBlob(canvas, 'image/jpeg', 0.92));
  const small = scaledCopy(canvas, 420);
  const thumb0 = small.toDataURL('image/jpeg', 0.75);
  freeCanvas(small);
  return { id: newId(), blob, w: canvas.width, h: canvas.height, rot: 0, look: look || 'original', thumb0, thumb: thumb0 };
}

// kép rajzolása elforgatva (0 / 90 / 180 / 270 fok, órajárás szerint)
function drawTurned(img, w, h, rot, maxSide) {
  const side = rot % 180 !== 0;
  const s = Math.min(1, (maxSide || Infinity) / Math.max(w, h));
  const dw = Math.max(1, Math.round(w * s)), dh = Math.max(1, Math.round(h * s));
  const c = document.createElement('canvas');
  c.width = side ? dh : dw; c.height = side ? dw : dh;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2);
  x.rotate(rot * Math.PI / 180);
  x.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  return c;
}

async function pageCanvas(page, maxSide) {
  const bmp = await createImageBitmap(page.blob);
  const c = drawTurned(bmp, bmp.width, bmp.height, page.rot, maxSide);
  if (bmp.close) bmp.close();
  return c;
}

function turnedThumb(page) {
  if (!page.rot) return Promise.resolve(page.thumb0);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = drawTurned(img, img.naturalWidth, img.naturalHeight, page.rot);
      resolve(c.toDataURL('image/jpeg', 0.75));
      freeCanvas(c);
    };
    img.onerror = () => resolve(page.thumb0);
    img.src = page.thumb0;
  });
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

  const A4 = [595.28, 841.89];   // pontban; a lapot az arányát megtartva ebbe illesztjük (fekve is)
  for (let i = 0; i < n; i++) {
    const p = pages[i];
    const pid = 3 + 3 * i, cid = pid + 1, iid = pid + 2;
    const rot = p.rot || 0, side = rot % 180 !== 0;
    const w = side ? p.h : p.w, h = side ? p.w : p.h;
    const [bw, bh] = h >= w ? A4 : [A4[1], A4[0]];
    const k = Math.min(bw / w, bh / h);
    const pw = +(w * k).toFixed(2), ph = +(h * k).toFixed(2);

    offsets[pid] = pos;
    add(`${pid} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] ` +
        `/Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>\nendobj\n`);

    // a forgatás a PDF-ben csak egy mátrix, a képet nem kell újratömöríteni
    const m = rot === 90 ? `0 ${-ph} ${pw} 0 0 ${ph}` : rot === 180 ? `${-pw} 0 0 ${-ph} ${pw} ${ph}`
      : rot === 270 ? `0 ${ph} ${-pw} 0 ${pw} 0` : `${pw} 0 0 ${ph} 0 0`;
    const content = `q ${m} cm /Im0 Do Q`;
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
  if (format === 'jpg' && !page.rot) return page.blob;
  const c = await pageCanvas(page);
  try { return await stripImage(await canvasToBlob(c, format === 'png' ? 'image/png' : 'image/jpeg', 0.95)); } finally { freeCanvas(c); }
}

const pad2 = (n) => String(n).padStart(2, '0');
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}`;
}

const defaultName = () => t('file.base') + '_' + stamp();

/* Biztonságos fájlnév a beírt szövegből: nincs benne elérési út, vezérlőkarakter, írásirány-váltó
 * (amivel egy kiterjesztést el lehetne rejteni), foglalt név, és nem túl hosszú. */
const NAME_MAX = 80;
function cleanName(raw) {
  let v = String(raw || '').normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/\.(pdf|jpe?g|png)$/i, '');
  const enc = new TextEncoder();
  let chars = Array.from(v).slice(0, NAME_MAX);
  while (enc.encode(chars.join('')).length > 180) chars = chars.slice(0, -1);     // a fájlrendszer bájtban számol
  v = chars.join('').replace(/^[\s.\-]+|[\s.]+$/g, '');
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(v)) v = '_' + v;
  return v;
}

// A fájlok tartalma (név nélkül, hogy az átnevezéshez ne kelljen újra elkészíteni).
async function makeParts(pageList, format) {
  if (format === 'pdf') return [{ blob: await makePdf(pageList), ext: 'pdf' }];
  const out = [];
  for (const p of pageList) out.push({ blob: await pageBlob(p, format), ext: format });
  return out;
}

function nameFiles(parts, base) {
  const digits = String(parts.length).length;
  return parts.map((p, i) => new File([p.blob],
    base + (parts.length > 1 ? '_' + String(i + 1).padStart(digits, '0') : '') + '.' + p.ext, { type: p.blob.type }));
}

/* ------------------------------------------------------------------ */
/* Közös: letöltés és megosztás                                       */
/* ------------------------------------------------------------------ */
/* ---------- Android app: natív mentés és megosztás (AndroidBridge) ---------- */
const ANDROID = !!(window.AndroidBridge && window.AndroidBridge.begin);
const CHUNK = 3 * 262144;       // ennyi bájtot adunk át egyszerre, így nagy dokumentumnál sem fogy el a memória

let androidShared = null;       // ezt hívjuk, ha a megosztó menüben tényleg választottál appot
let androidJob = Promise.resolve();

// A fájlok átadása, majd mentés vagy megosztás. Egyszerre csak egy fut.
function toAndroid(files, end) {
  const job = async () => {
    const A = window.AndroidBridge;
    const must = (ok, what) => { if (!ok) throw new Error('Android: ' + what); };
    must(A.begin(), 'begin');
    for (const f of files) {
      must(A.file(f.name, f.type), 'file');
      for (let at = 0; at < f.size; at += CHUNK) {
        const bytes = new Uint8Array(await f.slice(at, at + CHUNK).arrayBuffer());
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        must(A.data(btoa(bin)), 'data');
      }
    }
    const r = JSON.parse(end(A));
    must(r.ok, r.error);
    return r;
  };
  const p = androidJob.then(job);
  androidJob = p.catch(() => {});
  return p;
}

async function androidSave(files) {
  try {
    const r = await toAndroid(files, (A) => A.save());
    toast(t('saved.android', { where: t(r.folder === 'pictures' ? 'folder.pictures' : 'folder.downloads') }), 5000);
    return true;
  } catch (e) {
    console.error(e);
    toast(t('saved.fail'), 5000);
    return false;
  }
}

async function androidShare(files, onShared) {
  try {
    androidShared = null;
    await toAndroid(files, (A) => { androidShared = onShared || null; return A.share(t('share.title')); });
  } catch (e) {
    console.error(e);
    androidShared = null;
    toast(t('share.fail'));
  }
}

function download(files) {
  if (ANDROID) return androidSave(files);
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
  if (ANDROID) return androidShare(files, onShared);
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
let pages = [];             // lezárt oldalak
let original = null;        // az aktuális oldal nyers képe
let quad = FULL();          // az aktuális vágás
let cropped = null;         // az aktuális, körbevágott oldal (javítás nélkül)
let shown = null;           // ugyanaz a választott kinézettel: ez kerül a dokumentumba
let shownLook = 'original';
let busy = false;
let session = null;         // { created, name, base }: az épp készülő dokumentum
let retakeId = null;        // újrafotózás: ennek az oldalnak a helyére kerül a kép
let scanFrom = 'home';      // a kamera Vissza gombja: 'home' | 'finish'
let finishFrom = 'scan';    // a Befejezés Vissza gombja: 'review' | 'scan' | 'home'
let lastPage = null;        // az utoljára lezárt oldal azonosítója
let touched = false;        // módosítottál-e az oldalakon a Befejezés képernyőn

function updateTitles() {
  const at = retakeId ? pages.findIndex((p) => p.id === retakeId) : -1;
  const title = at >= 0 ? t('page.retake', { n: at + 1 }) : t('page.n', { n: pages.length + 1 });
  $('#scan-title').textContent = title;
  $('#review-title').textContent = title;
  // újrafotózásnál csak elfogadni vagy megszakítani lehet
  $('#btn-continue').hidden = at >= 0;
  $('#btn-finish span').textContent = t(at >= 0 ? 'crop.done' : 'review.finish');
  $('#btn-discard span').textContent = t(at >= 0 ? 'cancel' : 'discard');
  $('#btn-scan-done').hidden = !pages.length || at >= 0;
  const thumb = $('#last-thumb');
  thumb.hidden = !pages.length || at >= 0;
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
  $('#gallery-btn').hidden = !settings.gallery;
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

function dropCurrent() {
  if (shown && shown !== cropped) freeCanvas(shown);
  freeCanvas(cropped); freeCanvas(original);
  original = null; cropped = null; shown = null; shownLook = 'original';
  lookToken++;
}

function setCropped(canvas) {
  if (shown && shown !== cropped) freeCanvas(shown);
  freeCanvas(cropped);
  cropped = canvas; shown = null; shownLook = 'original';
}

// A memória ürítése. A telefonra mentett, félbehagyott szkennelést nem törli.
function resetSession() {
  cancelParts();
  dropCurrent();
  pages = [];
  quad = FULL();
  busy = false;
  session = { created: Date.now(), name: '', base: defaultName() };
  retakeId = null; scanFrom = 'home'; finishFrom = 'scan'; lastPage = null; touched = false;
  lastCapturedLive = null; pendingNeedChange = null;
}

function goHome() {
  stopCamera();
  resetSession();
  renderHome();
  show('home');
  if (!draft.closing) switchToUpdate();
}

async function startScan() {
  const head = settings.draft ? await draft.peek() : null;
  if (head) {
    const what = await choose({
      title: t('draft.ask.title'),
      text: t('draft.ask.text', { pages: pagesText(head.order.length) }),
      buttons: [
        { value: 'resume', label: t('draft.resume') },
        { value: 'new', label: t('draft.new'), kind: 'danger' }
      ]
    });
    if (what === 'resume') { await resumeDraft(); return; }
    if (what !== 'new') return;
    await draft.clear();
  }
  resetSession();
  enterScan();
}

async function resumeDraft() {
  let d = null;
  try { d = await draft.load(); } catch (e) { console.error(e); }
  if (!d) { toast(t('draft.gone')); renderHome(); return; }
  resetSession();
  pages = d.pages;
  session.created = d.created;
  session.name = cleanName(d.name);
  if (settings.organize) openFinish('home'); else enterScan();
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

/* ---------- Képjavítás (háttérszálon; ha az nem indul el, a fő szálon) ---------- */
const enhancer = {
  worker: null, failed: false, seq: 0, waiting: new Map(),

  start() {
    if (this.worker || this.failed) return;
    const fail = () => {
      clearTimeout(timer);
      if (this.worker) this.worker.terminate();
      this.failed = true; this.worker = null;
      for (const j of this.waiting.values()) j.reject(new Error('worker'));
      this.waiting.clear();
    };
    const timer = setTimeout(fail, 6000);     // ha a háttérszál el sem indul, a fő szálon számolunk
    try {
      this.worker = new Worker('enhancework.js');
      this.worker.onerror = fail;
      this.worker.onmessage = (e) => {
        if (e.data.ready) { clearTimeout(timer); return; }
        const j = this.waiting.get(e.data.id);
        this.waiting.delete(e.data.id);
        if (!j) return;
        if (e.data.error) j.reject(new Error(e.data.error)); else j.resolve(e.data.data);
      };
    } catch (e) { fail(); }
  },

  // új vásznat ad vissza, az eredetihez nem nyúl
  async run(canvas, mode) {
    const w = canvas.width, h = canvas.height;
    const read = () => canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h);
    let px = null;
    this.start();
    if (this.worker) {
      const img = read(), id = ++this.seq;
      try {
        px = new Uint8ClampedArray(await new Promise((resolve, reject) => {
          this.waiting.set(id, { resolve, reject });
          this.worker.postMessage({ id, data: img.data.buffer, width: w, height: h, mode }, [img.data.buffer]);
        }));
      } catch (e) { px = null; }
    }
    if (!px) {
      const img = read();
      await nextFrame();
      window.Enhance.process(img.data, w, h, mode);
      px = img.data;
    }
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    out.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
    return out;
  }
};

let lookToken = 0;
async function applyLook(mode) {
  const token = ++lookToken, base = cropped;
  const want = settings.enhance && LOOKS.includes(mode) ? mode : 'original';
  let c = base;
  if (want !== 'original') {
    try { c = await enhancer.run(base, want); } catch (e) { console.error(e); toast(t('look.fail')); c = base; }
  }
  if (token !== lookToken || base !== cropped) { if (c !== base) freeCanvas(c); return; }
  if (shown && shown !== cropped) freeCanvas(shown);
  shown = c;
  shownLook = c === base ? 'original' : want;
}

function renderLooks() {
  $('#looks').hidden = !settings.enhance;
  document.querySelectorAll('#looks button').forEach((b) => {
    const on = b.dataset.look === shownLook;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}

async function pickLook(mode) {
  if (busy || !cropped || mode === shownLook) return;
  settings.look = mode;           // a következő oldal is így készül
  saveSettings();
  busy = true;
  $('#review-busy').hidden = false;
  await nextFrame();
  try { await applyLook(mode); } finally { busy = false; $('#review-busy').hidden = true; }
  if (current === 'review') { drawReview(); renderLooks(); }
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
    dropCurrent();
    original = scaledCopy(canvas, MAX_SRC);
    if (canvas !== original) freeCanvas(canvas);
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
      setCropped(warpQuad(original, quad));
      await applyLook(settings.look);
      showReview();
    } else if (settings.autoCrop && settings.manualCrop) {
      // bizonytalan: inkább a kézi igazítást mutatjuk, mint hogy rosszul vágjunk
      setCropped(scaledCopy(original, MAX_OUT));
      openCrop(suggestionFor(det), hasSuggestion(det) ? 'uncertain' : 'notfound');
    } else {
      setCropped(warpQuad(original, quad));
      await applyLook(settings.look);
      showReview();
      if (settings.autoCrop) toast(t('crop.skipped'));
    }
  } catch (e) {
    console.error(e);
    toast(t('err.process'));
  } finally {
    setBusy(false);
  }
}

function drawReview() {
  const src = shown || cropped, view = $('#review-canvas');
  const s = Math.min(1, 1400 / Math.max(src.width, src.height));
  view.width = Math.round(src.width * s);
  view.height = Math.round(src.height * s);
  const x = view.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, view.width, view.height);
}

function showReview() {
  updateTitles();
  drawReview();
  renderLooks();
  $('#btn-crop').hidden = !settings.manualCrop;
  updateShakeHint();
  show('review');
}

// Újra: eldobja az oldalt, és ugyanazt újra beolvassa.
function rescan() {
  if (busy) return;
  dropCurrent();
  pendingNeedChange = null;
  enterScan();
}

// Az előnézeten lévő oldal eltárolása (a listában és a félbehagyott szkennelésben is).
async function storePage() {
  const page = await makePage(shown || cropped, shownLook);
  const at = retakeId ? pages.findIndex((p) => p.id === retakeId) : -1;
  if (at >= 0) {
    pages[at] = page;
  } else {
    pages.push(page);
  }
  // Csak akkor lépünk tovább, ha az oldal már biztonságban van (de egy akadozó tárhelyre nem várunk sokáig).
  await Promise.race([draft.save(page), new Promise((r) => setTimeout(r, 1500))]);
  if (at >= 0) draft.drop(retakeId);
  retakeId = null;
  lastPage = page.id;
  return at >= 0;
}

// Folytatás: eltárolja az oldalt, jöhet a következő.
async function keepAndContinue() {
  if (busy || !cropped) return;
  busy = true;
  try {
    await storePage();
  } catch (e) {
    console.error(e);
    toast(t('err.savePage'));
    return;
  } finally {
    busy = false;
  }
  dropCurrent();
  pendingNeedChange = lastCapturedLive;   // ugyanazt a lapot ne fotózza le újra magától
  enterScan();
}

// Befejezés: eltárolja az utolsó oldalt, és jön a mentés / megosztás.
async function finish() {
  if (busy || !cropped) return;
  busy = true;
  let replaced = false;
  try {
    replaced = await storePage();
  } catch (e) {
    console.error(e);
    toast(t('err.savePage'));
    return;
  } finally {
    busy = false;
  }
  stopCamera();
  touched = replaced;
  openFinish(replaced ? 'scan' : 'review');
}

// Befejezés a kamerából: nincs több oldal.
function finishFromScan() {
  if (busy || !pages.length) return;
  stopCamera();
  openFinish('scan');
}

// Elvetés: minden beolvasott oldal eldobása, vissza a főoldalra.
async function discardAll() {
  if (busy) return;
  if (current === 'review' && retakeId) { cancelRetake(); return; }
  const count = pages.length + (current === 'review' && cropped ? 1 : 0);
  const ok = await ask({
    title: t('dlg.discard.title'),
    text: count > 1 ? t('dlg.discard.textN', { n: count }) : t('dlg.discard.text1'),
    ok: t('discard'),
    danger: true
  });
  if (!ok) return;
  draft.clear();
  goHome();
}

function cancelRetake() {
  retakeId = null;
  dropCurrent();
  stopCamera();
  openFinish('scan');
}

// Vissza a kamerából.
async function leaveScan() {
  if (busy) return;
  if (retakeId) { cancelRetake(); return; }
  if (scanFrom === 'finish' && pages.length) { stopCamera(); openFinish(finishFrom === 'home' ? 'home' : 'scan'); return; }
  if (pages.length) {
    if (settings.draft) {
      const n = pages.length;
      goHome();
      toast(t('draft.kept', { pages: pagesText(n) }), 4500);
      return;
    }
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
  if (!settings.loupe) return;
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
  if (!settings.loupe) return p;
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
      if (moved && settings.loupe) { snapCornerToEdges(i); renderCrop(); }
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
  if (busy) return;
  quad = editQuad.map((p) => ({ x: p.x, y: p.y }));
  await redoReview(() => setCropped(warpQuad(original, quad)));
}

// Vissza a vágásból: ha még nem volt vágás, a teljes kép marad.
async function cancelCrop() {
  if (busy) return;
  if (shown) { showReview(); return; }
  await redoReview(() => {});
}

async function redoReview(change) {
  busy = true;
  $('#btn-crop').hidden = !settings.manualCrop;
  $('#review-busy').hidden = false;
  show('review');
  await nextFrame();
  try {
    change();
    await applyLook(settings.look);
  } catch (e) {
    console.error(e);
    toast(t('err.process'));
  } finally {
    busy = false;
    $('#review-busy').hidden = true;
  }
  cropPixels = null;
  showReview();
}

/* ------------------------------------------------------------------ */
/* Befejezés: mentés / megosztás                                      */
/* ------------------------------------------------------------------ */
let readyParts = null;      // a kész fájlok tartalma (név nélkül)
let filesToken = 0;
let partsTimer = null;

function fillThumbs(container, thumbs) {
  container.textContent = '';
  thumbs.forEach((src, i) => {
    const wrap = make('div', 't');
    wrap.append(makeThumb(src), make('span', 'n', i + 1));
    container.append(wrap);
  });
}

function cancelParts() {
  filesToken++;
  clearTimeout(partsTimer);
  readyParts = null;
}

function openFinish(from) {
  finishFrom = from;
  scanFrom = 'home';
  retakeId = null;
  show('finish');
  renderFinish();
  prepareParts();
}

function finishSummary(size) {
  return `${pagesText(pages.length)} · ${FORMAT_NAMES[settings.format]}${size ? ' · ' + formatSize(size) : ''}`;
}

function renderFinish() {
  $('#finish-sub').textContent = finishSummary();
  $('#name-row').hidden = !settings.naming;
  $('#doc-name').value = session.name;
  $('#doc-name').placeholder = session.base;
  $('#name-ext').textContent = '.' + settings.format;
  $('#thumbs').hidden = settings.organize;
  $('#pages').hidden = !settings.organize;
  $('#pages-hint').hidden = !settings.organize;
  if (settings.organize) renderPages(); else fillThumbs($('#thumbs'), pages.map((p) => p.thumb));
}

// A fájlt előre elkészítjük, hogy a Megosztás gomb azonnal, kattintásra működjön
// (a böngésző csak közvetlen érintésre enged megosztani).
function prepareParts(delay = 0) {
  cancelParts();
  $('#btn-save').disabled = true;
  $('#btn-share').disabled = true;
  $('#finish-status').textContent = t('finish.preparing');
  $('#finish-sub').textContent = finishSummary();
  const token = filesToken, list = pages.slice(), format = settings.format;
  partsTimer = setTimeout(() => {
    makeParts(list, format).then((parts) => {
      if (token !== filesToken) return;
      readyParts = parts;
      $('#finish-sub').textContent = finishSummary(parts.reduce((n, p) => n + p.blob.size, 0));
      $('#btn-save').disabled = false;
      $('#btn-share').disabled = false;
      $('#finish-status').textContent = parts.length > 1 ? t('finish.readyN', { n: parts.length }) : t('finish.ready1');
    }).catch((e) => {
      console.error(e);
      if (token === filesToken) $('#finish-status').textContent = t('finish.fail');
    });
  }, delay);
}

function backFromFinish() {
  if (busy) return;          // mentés közben ne lehessen elvinni a dokumentumot
  cancelParts();
  if (finishFrom === 'home') { goHome(); return; }        // a félbehagyott szkennelés megmarad
  const last = pages[pages.length - 1];
  if (finishFrom === 'review' && !touched && cropped && last && last.id === lastPage) {
    pages.pop();
    draft.drop(last.id);
    showReview();
    startCamera();   // hogy az Újra / Folytatás azonnal működjön
    return;
  }
  toCamera('home');
}

// Vissza a kamerához. from: hová visz majd a kamera Vissza gombja.
function toCamera(from) {
  cancelParts();
  dropCurrent();
  scanFrom = from;
  pendingNeedChange = lastCapturedLive;
  enterScan();
}

// további oldal: a kamerából a Vissza ide hoz vissza
function addPage() { if (!busy) toCamera('finish'); }

const fileBase = () => (settings.naming && session.name) || session.base;

function completeFinish(files) {
  const list = pages.slice(), format = settings.format, name = settings.naming ? session.name : '', created = session.created;
  const saved = recordDocument(files, list, format, name);
  draft.closing = true;       // a főoldalon már ne ajánlja fel folytatásra
  goHome();
  // Az előzmény mentése után törölhető a piszkozat, és frissül a főoldal.
  saved.then(() => draft.forget(created, list.map((p) => p.id))).then(() => {
    draft.closing = false;
    if (current === 'home') { renderHome(); switchToUpdate(); }
  });
}

// Android: az átadás alatt ne lehessen kétszer elindítani
async function whileBusy(job) {
  const buttons = ['#btn-save', '#btn-share', '#doc-save', '#doc-share'].map($);
  busy = true;
  buttons.forEach((b) => { b.disabled = true; });
  try { return await job(); } finally {
    busy = false;
    buttons.forEach((b) => { b.disabled = false; });
  }
}

async function saveToPhone() {
  if (!readyParts || busy) return;
  const files = nameFiles(readyParts, fileBase());
  if (ANDROID) {
    // csak sikeres mentés után zárjuk le a dokumentumot
    if (await whileBusy(() => androidSave(files))) completeFinish(files);
    return;
  }
  download(files);
  toast(settings.format === 'pdf' ? t('saved.pdf') : t('saved.other'), 5000);
  completeFinish(files);
}

function shareFinished() {
  if (!readyParts || busy) return;
  const files = nameFiles(readyParts, fileBase());
  const done = () => completeFinish(files);
  if (ANDROID) whileBusy(() => androidShare(files, done)); else shareFiles(files, done);
}

/* ------------------------------------------------------------------ */
/* Oldalak rendezése                                                   */
/* ------------------------------------------------------------------ */
function renderPages() {
  const grid = $('#pages');
  grid.textContent = '';
  pages.forEach((p, i) => {
    const b = make('button', 'page-tile');
    b.dataset.id = p.id;
    b.setAttribute('aria-label', t('page.n', { n: i + 1 }));
    b.append(makeThumb(p.thumb), make('span', 'n', i + 1));
    grid.append(b);
  });
  const add = make('button', 'page-tile add');
  add.id = 'page-add';
  add.append(makeIcon('plus'), make('span', '', t('pages.add')));
  add.addEventListener('click', addPage);
  grid.append(add);
}

function pagesChanged(page) {
  touched = true;
  draft.save(page);
}

/* Átrendezés: hosszan nyomva "felemeled" az oldalt, és a helyére húzod. */
function setupPageGrid() {
  const grid = $('#pages'), box = $('#finish-main');
  let press = null, drag = null, muteClick = false;
  const tiles = () => [...grid.querySelectorAll('.page-tile[data-id]')];

  const place = (x, y) => {
    const e = drag.tile;
    e.style.transform = 'none';
    const r = e.getBoundingClientRect();
    e.style.transform = `translate(${x - drag.dx - r.left}px, ${y - drag.dy - r.top}px) scale(1.05)`;
  };
  const begin = () => {
    if (!press || pages.length < 2) return;
    const r = press.tile.getBoundingClientRect();
    drag = { tile: press.tile, dx: press.x - r.left, dy: press.y - r.top };
    drag.tile.classList.add('dragging');
    if (navigator.vibrate) navigator.vibrate(12);
    place(press.x, press.y);
  };
  const stop = (commit) => {
    if (press) clearTimeout(press.timer);
    press = null;
    if (!drag) return;
    drag.tile.classList.remove('dragging');
    drag.tile.style.transform = '';
    drag = null;
    muteClick = true;
    setTimeout(() => { muteClick = false; }, 60);
    const order = tiles().map((e) => e.dataset.id);
    if (commit && order.join() !== pages.map((p) => p.id).join()) {
      pages = order.map((id) => pages.find((p) => p.id === id));
      pagesChanged();
      prepareParts(250);
    }
    renderPages();
  };

  grid.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.page-tile[data-id]');
    if (!tile || !e.isPrimary || e.button > 0) return;
    press = { tile, x: e.clientX, y: e.clientY, pointer: e.pointerId, timer: setTimeout(begin, 280) };
  });
  window.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.pointer) return;
    if (!drag) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) stop(false);   // görgetés, nem húzás
      return;
    }
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const over = under && under.closest('.page-tile[data-id]');
    if (over && over !== drag.tile && grid.contains(over)) {
      const list = tiles();
      if (list.indexOf(drag.tile) < list.indexOf(over)) over.after(drag.tile); else over.before(drag.tile);
      tiles().forEach((q, i) => { q.querySelector('.n').textContent = i + 1; });
    }
    const r = box.getBoundingClientRect();
    if (e.clientY < r.top + 50) box.scrollBy(0, -14); else if (e.clientY > r.bottom - 50) box.scrollBy(0, 14);
    place(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => { if (press && e.pointerId === press.pointer) stop(true); });
  window.addEventListener('pointercancel', (e) => { if (press && e.pointerId === press.pointer) stop(false); });
  // húzás közben ne görgessen a lista (ezt csak nem passzív figyelőből lehet tiltani)
  grid.addEventListener('touchmove', (e) => { if (drag) e.preventDefault(); }, { passive: false });
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('click', (e) => {
    const tile = e.target.closest('.page-tile[data-id]');
    if (tile && !muteClick) openPage(tile.dataset.id);
  });
}

/* ---------- Egy oldal szerkesztése ---------- */
let pageId = null;
let pageToken = 0;
const pageAt = () => pages.findIndex((p) => p.id === pageId);

function openPage(id) {
  if (busy) return;
  pageId = id;
  const view = $('#page-canvas');
  view.width = view.height = 1;
  show('page');
  renderPage();
}

async function renderPage() {
  const i = pageAt(), p = pages[i], token = ++pageToken;
  if (!p) { closePage(); return; }
  $('#page-title').textContent = t('page.of', { n: i + 1, all: pages.length });
  $('#page-earlier').disabled = i === 0;
  $('#page-later').disabled = i === pages.length - 1;
  try {
    const c = await pageCanvas(p, 1400);
    if (token === pageToken) {
      const view = $('#page-canvas');
      view.width = c.width; view.height = c.height;
      view.getContext('2d').drawImage(c, 0, 0);
    }
    freeCanvas(c);
  } catch (e) { console.error(e); toast(t('err.open')); }
}

function closePage() {
  pageToken++;
  show('finish');
  renderFinish();
  prepareParts();
}

async function turnPage(deg) {
  const p = pages[pageAt()];
  if (!p) return;
  p.rot = (p.rot + deg + 360) % 360;
  renderPage();
  p.thumb = await turnedThumb(p);
  pagesChanged(p);
}

function movePage(step) {
  const i = pageAt(), j = i + step;
  if (i < 0 || j < 0 || j >= pages.length) return;
  [pages[i], pages[j]] = [pages[j], pages[i]];
  pagesChanged();
  renderPage();
}

async function deletePage() {
  const i = pageAt();
  if (i < 0) return;
  const only = pages.length === 1;
  const ok = await ask({
    title: t('dlg.page.title', { n: i + 1 }),
    text: only ? t('dlg.page.only') : t('dlg.page.text'),
    ok: t('delete'),
    danger: true
  });
  if (!ok) return;
  if (only) { draft.clear(); goHome(); return; }
  const [p] = pages.splice(i, 1);
  touched = true;
  draft.drop(p.id);
  closePage();
}

function retakePage() {
  const p = pages[pageAt()];
  if (!p) return;
  cancelParts();
  dropCurrent();
  retakeId = p.id;
  pendingNeedChange = null;
  enterScan();
}

/* ---------- Saját fájlnév ---------- */
function setupName() {
  const input = $('#doc-name');
  let timer = null;
  input.addEventListener('input', () => {
    session.name = cleanName(input.value);
    clearTimeout(timer);
    timer = setTimeout(() => draft.save(), 400);
  });
  input.addEventListener('blur', () => { input.value = session.name; });   // a ténylegesen használt név látszik
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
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
  $('#doc-title').textContent = meta.name || formatDate(meta.created);
  $('#doc-sub').textContent = `${meta.name ? formatDate(meta.created) + ' · ' : ''}${pagesText(meta.pages)} · ${formatName(meta.format)}`;
  fillThumbs($('#doc-thumbs'), meta.thumbs || [meta.thumb]);
  $('#doc-save').disabled = true;
  $('#doc-share').disabled = true;

  try {
    const recs = await history.files(id);
    if (token !== docToken) return;
    if (!recs) throw new Error('hiányzó fájl');
    docFiles = recs.map((r) => new File([r.data || r.blob], r.name, { type: r.type }));   // a régi verzió még Blobot tárolt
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
  syncMotion();
}

// Az érzékelő csak az eredmény képernyőjén működik, máshol feleslegesen fogyasztana.
function syncMotion() {
  const want = motionState === 'granted' && settings.shake && current === 'review' && !document.hidden;
  if (want === motionListening) return;
  motionListening = want;
  lastMag = null;
  spikes = [];
  if (want) window.addEventListener('devicemotion', onMotion);
  else window.removeEventListener('devicemotion', onMotion);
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
  if (motionState === 'denied') return t(ANDROID ? 'shake.unsupported' : 'shake.denied');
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
  $('#stats').hidden = !settings.stats;
  renderFormat();
  renderStreak();
  renderDraftCard();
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

// kapcsoló a lapon -> beállítás
const SWITCHES = {
  'set-live': 'liveFrame', 'set-autoshoot': 'autoShoot', 'set-gallery': 'gallery', 'set-shake': 'shake',
  'set-autocrop': 'autoCrop', 'set-manualcrop': 'manualCrop', 'set-loupe': 'loupe', 'set-enhance': 'enhance',
  'set-organize': 'organize', 'set-naming': 'naming', 'set-draft': 'draft', 'set-history': 'history',
  'set-streak': 'streak', 'set-stats': 'stats'
};

function renderSettings() {
  renderLang();
  renderFormat();
  for (const [id, key] of Object.entries(SWITCHES)) $('#' + id).checked = settings[key];
  // ami egy másik funkcióra épül, az annak a kikapcsolásakor nem állítható
  $('#set-live').disabled = !settings.autoCrop;
  $('#set-autoshoot').disabled = !settings.autoCrop || !settings.liveFrame;
  $('#set-loupe').disabled = !settings.manualCrop;
  $('#shake-status').textContent = settings.shake && (motionState === 'denied' || motionState === 'unsupported') ? shakeMessage() : '';
}

// Kikapcsoláskor a funkcióhoz tárolt adat sorsát is tisztázzuk. false: a kikapcsolást visszavontad.
async function beforeSwitchOff(key) {
  if (key === 'draft') {
    const head = await draft.peek();
    if (head) {
      const ok = await ask({
        title: t('dlg.draftOff.title'),
        text: t('dlg.draftOff.text', { pages: pagesText(head.order.length) }),
        ok: t('dlg.draftOff.ok'),
        danger: true
      });
      if (!ok) return false;
    }
    await draft.clear();
  }
  if (key === 'history') {
    let n = 0;
    try { n = (await history.list()).length; } catch (e) { /* nincs mit törölni */ }
    if (n) {
      const what = await choose({
        title: t('dlg.histOff.title'),
        text: t('dlg.histOff.text', { n }),
        buttons: [
          { value: 'delete', label: t('dlg.histOff.delete'), kind: 'danger' },
          { value: 'keep', label: t('dlg.histOff.keep'), kind: 'ghost' }
        ]
      });
      if (what === null) return false;
      if (what === 'delete') await clearHistory();
    }
  }
  return true;
}

async function clearHistory() {
  try { await history.clear(); } catch (e) { console.warn(e); }
  // Android: a megosztáshoz ideiglenesen kiírt fájlokat is töröljük
  if (window.AndroidBridge && window.AndroidBridge.clearShared) window.AndroidBridge.clearShared();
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
  $('#draft-resume').addEventListener('click', async () => {
    if (settings.shake) await enableShake();
    resumeDraft();
  });
  $('#draft-discard').addEventListener('click', async () => {
    const head = await draft.peek();
    if (!head) { renderHome(); return; }
    const n = head.order.length;
    const ok = await ask({
      title: t('dlg.discard.title'),
      text: n > 1 ? t('dlg.discard.textN', { n }) : t('dlg.discard.text1'),
      ok: t('discard'),
      danger: true
    });
    if (!ok) return;
    await draft.clear();
    renderHome();
  });
}

function setupSettings() {
  document.querySelectorAll('#lang-seg button').forEach((b) => {
    b.addEventListener('click', () => setLanguage(b.dataset.lang));
  });
  document.querySelectorAll('input[name=format]').forEach((r) => {
    r.addEventListener('change', () => { if (r.checked) setFormat(r.value); });
  });
  for (const [id, key] of Object.entries(SWITCHES)) {
    $('#' + id).addEventListener('change', async (e) => {
      const on = e.target.checked;
      // a mozgásérzékelő engedélye közvetlen érintéshez kötött, ezért ez az első
      if (key === 'shake' && on) await enableShake();
      if (!on && !(await beforeSwitchOff(key))) { renderSettings(); return; }
      settings[key] = on;
      saveSettings();
      if (key === 'streak') registerOpen();     // a mai nap a visszakapcsoláskor is számít
      renderSettings();
    });
  }
  $('#btn-clear-history').addEventListener('click', async () => {
    const ok = await ask({
      title: t('dlg.clear.title'),
      text: t('dlg.clear.text'),
      ok: t('delete'),
      danger: true
    });
    if (!ok) return;
    await clearHistory();
    toast(t('dlg.clear.done'));
  });
  $('#settings-back').addEventListener('click', () => { renderHome(); show('home'); switchToUpdate(); });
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
let updateReady = false;
function switchToUpdate() {
  if (!updateReady || current !== 'home' || !$('#dialog').hidden) return;
  updateReady = false;
  location.reload();
}

function init() {
  hydrateIcons();
  registerOpen();
  setupHome();
  setupSettings();
  setupCropHandles();
  setupPageGrid();
  setupName();
  resetSession();
  renderHome();

  // Kamera
  $('#btn-scan-back').addEventListener('click', leaveScan);
  $('#btn-shutter').addEventListener('click', shoot);
  $('#btn-scan-done').addEventListener('click', finishFromScan);
  $('#last-thumb').addEventListener('click', finishFromScan);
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
  document.querySelectorAll('#looks button').forEach((b) => b.addEventListener('click', () => pickLook(b.dataset.look)));

  // Egy oldal szerkesztése
  $('#page-back').addEventListener('click', closePage);
  $('#page-delete').addEventListener('click', deletePage);
  $('#page-left').addEventListener('click', () => turnPage(-90));
  $('#page-right').addEventListener('click', () => turnPage(90));
  $('#page-earlier').addEventListener('click', () => movePage(-1));
  $('#page-later').addEventListener('click', () => movePage(1));
  $('#page-retake').addEventListener('click', retakePage);

  // Vágás
  $('#crop-cancel').addEventListener('click', cancelCrop);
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
  $('#doc-save').addEventListener('click', async () => {
    if (!docFiles || busy) return;
    if (ANDROID) { await whileBusy(() => androidSave(docFiles)); return; }
    download(docFiles);
    toast(t('saved.short'), 4000);
  });
  $('#doc-share').addEventListener('click', () => {
    if (!docFiles || busy) return;
    if (ANDROID) whileBusy(() => androidShare(docFiles)); else shareFiles(docFiles);
  });

  window.addEventListener('resize', () => { if (current === 'crop') { layoutCropStage(); renderCrop(); } });

  document.addEventListener('visibilitychange', () => {
    syncMotion();
    if (document.visibilityState !== 'visible') {
      pauseCamera();
      return;
    }
    registerOpen();
    if (current === 'home') renderHome();
    // elutasított kamerát nem kérünk újra magunktól (arra az Újra próbál gomb való)
    if (current === 'scan' && (camWorked || camPending)) startCamera();
  });

  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !ANDROID) {
    // Ha közben új verzió töltődött le, a főoldalon azonnal átváltunk rá (régi és új fájl így nem keveredik).
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', () => { updateReady = true; switchToUpdate(); });
    }
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
  }
  // A főképernyőre tett appnál kérjük, hogy helyhiánynál se törlődjenek az adatai (sorozat, előzmények).
  const installed = navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  if (installed && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Az Android szól, ha a megosztó menüben tényleg választottál appot (megszakításkor nem zárjuk le a dokumentumot).
function onShared() {
  const f = androidShared;
  androidShared = null;
  if (f) f();
}

// Android vissza gomb: a látható nézet saját „vissza” gombját nyomja meg; a főoldalon kilép (false)
function androidBack() {
  if (!$('#dialog').hidden) { $('#dlg-cancel').click(); return true; }
  const map = { scan: '#btn-scan-back', review: '#btn-discard', crop: '#crop-cancel', finish: '#finish-back', page: '#page-back', doc: '#doc-back', settings: '#settings-back' };
  const sel = map[current];
  if (!sel) return false;
  $(sel).click();
  return true;
}

// Tesztekhez és az Android héjhoz
window.Szk = { warpQuad, makePdf, FULL, makePage, stripImage, cleanName, pageRatio, androidBack, onShared };

// Idegen oldalba ágyazva nem indul el (így nem lehet rávenni, hogy észrevétlenül kattints benne).
if (window.top === window.self) init(); else document.body.textContent = 'Szkenner';
})();
