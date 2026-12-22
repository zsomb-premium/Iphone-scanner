/* Háttérszál a képjavításhoz, hogy a felület ne akadjon meg. Csak számol, semmit nem tárol és nem küld. */
self.importScripts('enhance.js');

self.onmessage = (e) => {
  const { id, data, width, height, mode } = e.data;
  try {
    const px = new Uint8ClampedArray(data);
    self.Enhance.process(px, width, height, mode);
    self.postMessage({ id, data: px.buffer }, [px.buffer]);
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
self.postMessage({ ready: true });
