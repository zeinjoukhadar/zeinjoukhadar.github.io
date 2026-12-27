/* Photos chosen in the dashboard wait here, in this browser only, until they are published.
   heal() shows them in the dashboard and in the preview while the site does not have the file yet. */
window.ZJ_PHOTOS = (() => {
  const mem = new Map(), NAME = /assets\/gallery\/u-[\w.-]+/;
  const db = new Promise((ok) => {
    try {
      const r = indexedDB.open("zjPhotos", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("p");
      r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  const run = async (mode, fn) => {
    const d = await db; if (!d) return undefined;
    return new Promise((ok, no) => { const t = d.transaction("p", mode), q = fn(t.objectStore("p")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
  };
  const put = async (k, blob) => { mem.set(k, blob); try { await run("readwrite", (s) => s.put(blob, k)); } catch { /* kept in memory until the page closes */ } };
  const get = async (k) => { if (mem.has(k)) return mem.get(k); try { return await run("readonly", (s) => s.get(k)); } catch { return undefined; } };
  const del = async (k) => { mem.delete(k); try { await run("readwrite", (s) => s.delete(k)); } catch { /* nothing to remove */ } };
  const keys = async () => { try { return (await run("readonly", (s) => s.getAllKeys())) || []; } catch { return []; } };
  const urls = new Map();
  async function fix(img) {
    const k = (String(img.getAttribute("src")).match(NAME) || [])[0]; if (!k) return;
    if (!urls.has(k)) { const b = await get(k); if (!b) return; urls.set(k, URL.createObjectURL(b)); }
    if (String(img.getAttribute("src")).includes(k)) img.src = urls.get(k);
  }
  function heal() {
    document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") fix(e.target); }, true);
    document.querySelectorAll("img").forEach((i) => { if (i.complete && !i.naturalWidth) fix(i); });
  }
  return { put, get, del, keys, heal };
})();
