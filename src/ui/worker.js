"use strict";
importScripts("libheif.js");
self.onmessage = async ({ data }) => {
  try {
    const lib = await libheif(),
      decoder = new lib.HeifDecoder();
    const [im] = decoder.decode(new Uint8Array(data));
    if (!im) throw Error("HEIF");
    const width = im.get_width(),
      height = im.get_height();
    if (!width || !height || width * height > 64000000) throw Error("size");
    await new Promise((resolve, reject) =>
      im.display(
        { width, height, data: new Uint8ClampedArray(width * height * 4) },
        (out) => {
          if (!out) return reject(Error("decode"));
          const pixels = new Uint8ClampedArray(out.data);
          self.postMessage({ width, height, pixels }, [pixels.buffer]);
          resolve();
        },
      ),
    );
    im.free();
  } catch (e) {
    self.postMessage({ error: String(e.message).slice(0, 60) });
  }
};
