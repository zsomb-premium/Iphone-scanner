/* Élő lapfelismerés a kamera képén.
 *
 * - Háttérszálon (Web Worker) folyamatosan keresi a lapot kis felbontáson.
 * - A talált keretet a videó fölé rajzolja (zöld: biztos, sárga: bizonytalan).
 * - Tippeket ad: túl messze, kilóg a képből, kevés a fény, tartsd stabilan.
 * - Ha a lap több képkockán át biztosan és mozdulatlanul látszik, magától fotóz (kikapcsolható).
 * - A fotózás után a felismerés végső döntéséhez is felhasználható (több képkocka egyezése).
 */
(function (root) {
  'use strict';

  const LIVE_MAX = 480;          // élő felismerés felbontása (hosszabb oldal)
  const MIN_INTERVAL = 90;       // két felismerés között legalább ennyi ms
  const STABLE_TOL = 0.018;      // a sarkok ennyit mozdulhatnak (az átló arányában) stabil állapotban
  const STABLE_FRAMES = 3;       // ennyi egymást követő biztos, stabil találat kell
  const HOLD_MS = 900;           // ennyi ideig kell stabilnak lennie automatikus fotó előtt
  const ARM_DELAY = 1200;        // belépés után ennyi ideig nem fotóz magától

  let video, canvas, ctx, chip, ring, opts;
  let worker = null, workerBusy = false, workerFailed = false;
  let running = false, raf = 0, lastSent = 0, reqId = 0;
  let grab = null, grabCtx = null;
  let history = [];              // { t, quad, level, confidence, flags, area, mean }
  let shown = null;              // a kirajzolt (simított) keret
  let stableSince = 0, enteredAt = 0;
  let armed = false, needChange = null, sawEmpty = false;
  let fired = false;

  const diagDist = (a, b, aspect) => {
    // a két négyszög sarkainak legnagyobb eltérése, a képátló arányában
    let m = 0;
    for (let i = 0; i < 4; i++) {
      const dx = (a[i].x - b[i].x) * aspect, dy = a[i].y - b[i].y;
      m = Math.max(m, Math.hypot(dx, dy));
    }
    return m / Math.hypot(aspect, 1);
  };

  function ensureWorker() {
    if (worker || workerFailed) return;
    const fail = () => {
      clearTimeout(timer);
      if (worker) worker.terminate();
      workerFailed = true; worker = null; workerBusy = false;
    };
    const timer = setTimeout(fail, 6000);     // ha a háttérszál el sem indul, a fő szálon keresünk
    try {
      worker = new Worker('livework.js');
      worker.onmessage = (e) => {
        if (e.data.ready) { clearTimeout(timer); return; }
        workerBusy = false;
        onResult(e.data);
      };
      worker.onerror = fail;
    } catch (e) { fail(); }
  }

  function start(o) {
    opts = o;
    video = o.video; canvas = o.canvas; chip = o.chip; ring = o.ring;
    ctx = canvas.getContext('2d');
    history = []; shown = null; stableSince = 0; fired = false;
    enteredAt = performance.now();
    armed = false; sawEmpty = false;
    needChange = o.lastCaptured || null;   // a következő lapnál meg kell változnia a képnek
    if (!running) { running = true; ensureWorker(); loop(); }
    setChip(null);
    setRing(0);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setRing(0);
  }

  function frameSize() {
    return { vw: video.videoWidth, vh: video.videoHeight };
  }

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    draw();
    const { vw, vh } = frameSize();
    if (!vw || !vh || opts.isBusy() || document.hidden) return;
    const now = performance.now();
    if (now - lastSent < MIN_INTERVAL) return;
    if (worker ? workerBusy : (now - lastSent < 650)) return;
    lastSent = now;
    const s = Math.min(1, LIVE_MAX / Math.max(vw, vh));
    const w = Math.max(16, Math.round(vw * s)), h = Math.max(16, Math.round(vh * s));
    if (!grab) { grab = document.createElement('canvas'); }
    if (grab.width !== w || grab.height !== h) { grab.width = w; grab.height = h; grabCtx = null; }
    if (!grabCtx) { grabCtx = grab.getContext('2d', { willReadFrequently: true }); grabCtx.imageSmoothingQuality = 'high'; }
    try {
      grabCtx.drawImage(video, 0, 0, w, h);
      const im = grabCtx.getImageData(0, 0, w, h);
      const id = ++reqId;
      if (worker) {
        workerBusy = true;
        worker.postMessage({ id, data: im.data.buffer, width: w, height: h }, [im.data.buffer]);
      } else if (root.DocDetect) {
        // tartalék: fő szálon, ritkábban
        const r = root.DocDetect.detectImage(im);
        onResult({ id, quad: r.quad, edgeQuad: r.edgeQuad, level: r.level, confidence: r.confidence, flags: r.flags || [], area: r.info ? r.info.area : 0, mean: 128 });
      }
    } catch (e) { /* a videó még nem áll készen */ }
  }

  function onResult(r) {
    if (!running) return;
    const now = performance.now();
    const { vw, vh } = frameSize();
    const aspect = vw && vh ? vw / vh : 0.75;
    history.push({ t: now, quad: r.quad, level: r.level, confidence: r.confidence, flags: r.flags || [], area: r.area || 0, mean: r.mean });
    if (history.length > 12) history.shift();

    if (!r.quad || r.level === 'none') sawEmpty = true;

    // stabilitás: az utolsó néhány találat biztos és alig mozdul
    const last = history.slice(-STABLE_FRAMES);
    let stable = last.length === STABLE_FRAMES && last.every((h) => h.level === 'high' && h.quad);
    if (stable) {
      for (let i = 1; i < last.length && stable; i++) if (diagDist(last[i].quad, last[0].quad, aspect) > STABLE_TOL) stable = false;
    }
    if (stable) { if (!stableSince) stableSince = now; } else stableSince = 0;

    // automatikus fotó élesítése: belépés után kis szünet, és új lapnál változzon a kép
    if (!armed && now - enteredAt > ARM_DELAY) {
      if (!needChange) armed = true;
      else if (sawEmpty || (r.quad && diagDist(r.quad, needChange, aspect) > 0.06)) armed = true;
    }

    updateChip(r, stable);

    if (opts.autoShoot() && armed && !fired && stableSince) {
      const p = Math.min(1, (now - stableSince) / HOLD_MS);
      setRing(p);
      if (p >= 1) { fired = true; setRing(0); opts.onAutoShoot(); }
    } else {
      setRing(0);
    }
  }

  function updateChip(r, stable) {
    const tr = opts.t;
    if (r.mean !== undefined && r.mean < 38) return setChip(tr('live.dark'), 'warn');
    if (!r.quad || r.level === 'none') return setChip(tr('live.search'));
    const f = r.flags || [];
    if (f.includes('frame') || touchesEdge(r.quad)) return setChip(tr('live.edge'), 'warn');
    if (r.area && r.area < 0.12) return setChip(tr('live.closer'), 'warn');
    if (r.level !== 'high') return setChip(tr('live.unsure'), 'warn');
    if (stable && opts.autoShoot() && armed) return setChip(tr('live.hold'), 'ok');
    if (stable) return setChip(tr('live.ready'), 'ok');
    return setChip(tr('live.steady'), 'ok');
  }

  function touchesEdge(q) {
    return q.some((p) => p.x < 0.008 || p.y < 0.008 || p.x > 0.992 || p.y > 0.992);
  }

  let chipText = null, chipKind = null;
  function setChip(text, kind) {
    if (!chip) return;
    const txt = text || opts.t('scan.hint');
    if (txt === chipText && kind === chipKind) return;
    chipText = txt; chipKind = kind;
    chip.textContent = txt;
    chip.classList.toggle('ok', kind === 'ok');
    chip.classList.toggle('warn', kind === 'warn');
  }

  function setRing(p) {
    if (!ring) return;
    ring.style.setProperty('--p', String(p));
    ring.classList.toggle('on', p > 0);
  }

  // a videó tényleges (object-fit: contain) helye a dobozon belül
  function contentRect() {
    const bw = canvas.clientWidth, bh = canvas.clientHeight;
    const { vw, vh } = frameSize();
    if (!vw || !vh) return null;
    const s = Math.min(bw / vw, bh / vh);
    const w = vw * s, h = vh * s;
    return { x: (bw - w) / 2, y: (bh - h) / 2, w, h };
  }

  function draw() {
    const dpr = root.devicePixelRatio || 1;
    const bw = canvas.clientWidth, bh = canvas.clientHeight;
    if (canvas.width !== Math.round(bw * dpr) || canvas.height !== Math.round(bh * dpr)) {
      canvas.width = Math.round(bw * dpr); canvas.height = Math.round(bh * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, bw, bh);
    const last = history[history.length - 1];
    const fresh = last && performance.now() - last.t < 1200 && last.quad && last.level !== 'none' && last.confidence >= 0.45;
    if (!fresh) { shown = null; return; }
    const target = last.quad;
    if (!shown) shown = target.map((p) => ({ x: p.x, y: p.y }));
    else shown = shown.map((p, i) => ({ x: p.x + (target[i].x - p.x) * 0.35, y: p.y + (target[i].y - p.y) * 0.35 }));
    const R = contentRect();
    if (!R) return;
    const pts = shown.map((p) => [R.x + p.x * R.w, R.y + p.y * R.h]);
    const good = last.level === 'high';
    const col = good ? '52,199,89' : '255,180,84';
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = `rgba(${col},0.16)`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = `rgba(${col},0.95)`;
    ctx.stroke();
    for (const p of pts) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgb(${col})`; ctx.fill();
    }
  }

  /* A fotó pillanatában: az élő felismerés összefoglalója a végső döntéshez. */
  function summary() {
    const now = performance.now();
    const recent = history.filter((h) => now - h.t < 2000 && h.quad && h.level === 'high');
    if (recent.length < 2) return null;
    const { vw, vh } = frameSize();
    const aspect = vw && vh ? vw / vh : 0.75;
    const ref = recent[recent.length - 1].quad;
    const agreeing = recent.filter((h) => diagDist(h.quad, ref, aspect) <= STABLE_TOL * 1.5).length;
    return { quad: ref, frames: agreeing, aspect };
  }

  root.Live = { start, stop, summary, diagDist };
})(typeof self !== 'undefined' ? self : this);
