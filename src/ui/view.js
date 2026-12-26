(() => {
  "use strict";
  const root = "/webman/3rdparty/PoemHIF/";
  let enabled = false;
  const records = new WeakMap(),
    tasks = [];
  let running = 0,
    overlay = null;
  const isHif = (r) =>
    r &&
    !r.isdir &&
    /\.hif$/i.test(r.filename || r.path || "") &&
    typeof r.path === "string" &&
    r.path.startsWith("/");
  function source(r) {
    const obj = {
      file_id: r.file_id || r.path,
      filename: r.filename || r.path.split("/").pop(),
    };
    return SYNO.FileStation.UniversalViewer.utils.getOpenURL({
      get: (k) => obj[k],
    });
  }
  async function read(r, small, signal) {
    const url = new URL(source(r), location.href);
    if (url.origin !== location.origin) throw Error("origin");
    const res = await fetch(url, {
      mode: "same-origin",
      signal,
      headers: small ? { Range: "bytes=0-393215" } : {},
    });
    if (!res.ok || !res.body) throw Error("HTTP " + res.status);
    const reader = res.body.getReader(),
      limit = small ? 393216 : 100 * 1024 * 1024,
      parts = [];
    let n = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!small && value.length + n > limit) throw Error("100 MB");
        const chunk = value.subarray(0, limit - n);
        parts.push(chunk);
        n += chunk.length;
        if (n >= limit) break;
      }
    } finally {
      reader.cancel().catch(() => {});
    }
    const bytes = new Uint8Array(n);
    let pos = 0;
    for (const c of parts) {
      bytes.set(c, pos);
      pos += c.length;
    }
    if (String.fromCharCode(...bytes.subarray(4, 8)) !== "ftyp")
      throw Error("HEIF header");
    return bytes;
  }
  function embedded(b) {
    for (let i = 0; i < b.length - 4; i++) {
      if (b[i] !== 255 || b[i + 1] !== 216 || b[i + 2] !== 255) continue;
      let p = i + 2,
        frame = false;
      while (p + 4 < b.length && b[p] === 255) {
        const code = b[p + 1],
          len = b[p + 2] * 256 + b[p + 3];
        if (len < 2) break;
        if (code === 192 || code === 194) {
          const w = b[p + 7] * 256 + b[p + 8],
            h = b[p + 5] * 256 + b[p + 6];
          frame = w >= 80 && h >= 60 && w * h <= 8000000;
        }
        if (code === 218 && frame) {
          for (let j = p + len + 2; j + 1 < b.length; j++)
            if (b[j] === 255 && b[j + 1] === 217) return b.slice(i, j + 2);
          break;
        }
        p += len + 2;
      }
    }
  }
  function nativeImage(bytes, type) {
    return new Promise((ok, no) => {
      const img = new Image(),
        url = URL.createObjectURL(new Blob([bytes], { type }));
      img.onload = () => {
        URL.revokeObjectURL(url);
        ok(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        no(Error("image"));
      };
      img.src = url;
    });
  }
  let queue = Promise.resolve();
  function decode(bytes, small, signal) {
    const next = queue.then(async () => {
      if (signal.aborted) throw Error("cancel");
      try {
        return await nativeImage(bytes, "image/heic");
      } catch {}
      return new Promise((ok, no) => {
        const worker = new Worker(root + "worker.js?v=10");
        const end = () => {
          clearTimeout(timer);
          worker.terminate();
          signal.removeEventListener("abort", cancel);
        };
        const cancel = () => {
          end();
          no(Error("decode timeout"));
        };
        const timer = setTimeout(cancel, 55000);
        signal.addEventListener("abort", cancel, { once: true });
        worker.onerror = () => {
          end();
          no(Error("HEIF worker"));
        };
        worker.onmessage = ({ data }) => {
          end();
          try {
            if (data.error) throw Error(data.error);
            const c = document.createElement("canvas");
            c.width = data.width;
            c.height = data.height;
            c.getContext("2d").putImageData(
              new ImageData(data.pixels, c.width, c.height),
              0,
              0,
            );
            ok(c);
          } catch (e) {
            no(e);
          }
        };
        worker.postMessage(bytes.buffer, [bytes.buffer]);
      });
    });
    queue = next.catch(() => {});
    return next;
  }
  function resize(img, max) {
    const w = img.naturalWidth || img.width,
      h = img.naturalHeight || img.height,
      scale = Math.min(1, max / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  async function preview(r, small, signal) {
    if (small) {
      try {
        const jpg = embedded(await read(r, true, signal));
        if (jpg) return await nativeImage(jpg, "image/jpeg");
      } catch (e) {
        if (signal.aborted) throw e;
      }
    }
    return decode(await read(r, false, signal), small, signal);
  }
  function drain() {
    while (running < 3 && tasks.length) {
      const { img, r } = tasks.shift();
      if (!img.isConnected || records.get(img) !== r) continue;
      const ctrl = new AbortController(),
        timer = setTimeout(() => ctrl.abort(), 90000);
      running++;
      preview(r, true, ctrl.signal)
        .then((im) => {
          if (records.get(img) !== r || !img.isConnected) return;
          const src = resize(im, 360).toDataURL("image/jpeg", 0.92);
          img.src = src;
          img.style.opacity = "1";
          img.parentElement.classList.remove("thumb-loading");
          img.classList.add("fadein");
          img.title = "HIF · " + r.filename;
        })
        .catch((e) => {
          if (img.isConnected) img.title = "HIF · " + e.message;
        })
        .finally(() => {
          clearTimeout(timer);
          running--;
          drain();
        });
    }
  }
  function open(r) {
    if (overlay) overlay();
    const ctrl = new AbortController(),
      panel = document.createElement("div"),
      btn = document.createElement("button"),
      status = document.createElement("div");
    panel.style.cssText =
      "position:fixed;inset:0;z-index:2147483646;background:rgba(12,14,18,.96);display:flex;align-items:center;justify-content:center;color:white;font:15px system-ui";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", r.filename);
    btn.textContent = "×";
    btn.title = "关闭 (Esc)";
    btn.style.cssText =
      "position:absolute;right:24px;top:16px;color:white;background:#333;border:0;border-radius:50%;font:26px system-ui;width:40px;height:40px;cursor:pointer";
    status.textContent = r.filename + " · 读取中…";
    status.style.cssText = "position:absolute;bottom:16px;color:white";
    const esc = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    };
    function close() {
      ctrl.abort();
      panel.remove();
      document.removeEventListener("keydown", esc, true);
      overlay = null;
    }
    overlay = close;
    btn.onclick = close;
    panel.onclick = (e) => {
      if (e.target === panel) close();
    };
    document.addEventListener("keydown", esc, true);
    panel.append(btn, status);
    document.body.append(panel);
    btn.focus();
    preview(r, false, ctrl.signal)
      .then((im) => {
        if (ctrl.signal.aborted) return;
        const w = im.naturalWidth || im.width,
          h = im.naturalHeight || im.height;
        const out = resize(im, 3200);
        out.style.cssText = "max-width:96vw;max-height:86vh;object-fit:contain";
        panel.append(out);
        status.textContent = r.filename + " · " + w + " × " + h;
      })
      .catch((e) => {
        status.textContent = r.filename + " · 无法预览 (" + e.message + ")";
      });
  }
  function attach(img, r) {
    if (!enabled || !isHif(r) || !img || records.has(img)) return;
    records.set(img, r);
    tasks.push({ img, r });
    drain();
  }
  function scan() {
    for (const img of document.querySelectorAll(
      ".thumb-wrap img[thumbnails]",
    )) {
      const item = img.closest(".thumb-wrap"),
        path = img.dataset.hifPath || item.id;
      if (!path || !path.startsWith("/") || !/\.hif$/i.test(path)) continue;
      attach(img, {
        path,
        file_id: item.id || path,
        filename: path.split("/").pop(),
      });
    }
  }
  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  }
  fetch(root + "enabled.txt", { cache: "no-store", mode: "same-origin" })
    .then((r) => r.text())
    .then((t) => {
      if (t.trim() !== "hif-10") return;
      enabled = true;
      const watch = new MutationObserver((changes) => {
        for (const c of changes) {
          if (c.type === "attributes") {
            const img = c.target;
            if (records.has(img) && !img.src.startsWith("data:image/jpeg")) {
              records.delete(img);
              schedule();
            }
          } else if (c.addedNodes.length) schedule();
        }
      });
      watch.observe(document.documentElement, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["src"],
      });
      schedule();
      document.addEventListener(
        "dblclick",
        (e) => {
          const item = e.target.closest?.(".thumb-wrap");
          if (!item) return;
          const r = records.get(item.querySelector("img[thumbnails]"));
          if (!r) return;
          e.preventDefault();
          e.stopImmediatePropagation();
          open(r);
        },
        true,
      );
    })
    .catch(() => {});
})();
