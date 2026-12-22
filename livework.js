/* Háttérszál: az élő kamerakép felismerése, hogy a felület ne akadjon meg. */
self.importScripts('docdetect.js');

self.onmessage = (e) => {
  const { id, data, width, height } = e.data;
  let res = { id, quad: null, level: 'none', confidence: 0 };
  try {
    const img = { data: new Uint8ClampedArray(data), width, height };
    const r = self.DocDetect.detectImage(img);
    // átlagos fényesség (gyenge fény figyelmeztetéshez)
    let sum = 0, n = 0;
    const d = img.data;
    for (let i = 0; i < d.length; i += 4 * 37) { sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++; }
    res = {
      id,
      quad: r.quad || null,
      edgeQuad: r.edgeQuad || null,
      level: r.level,
      confidence: r.confidence || 0,
      flags: r.flags || [],
      area: r.info ? r.info.area : 0,
      mean: n ? sum / n : 0
    };
  } catch (err) {
    res.error = String(err);
  }
  self.postMessage(res);
};
self.postMessage({ ready: true });
