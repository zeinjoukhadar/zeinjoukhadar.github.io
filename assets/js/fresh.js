/* Shows new content as soon as possible. Loaded right after data.js.
   1. The device that published sees its edits at once, while GitHub is still sending them to everyone else.
   2. A page left open updates itself when the visitor comes back to it, unless they are filling in a form. */
window.ZJ_LIVE = (() => {
  const KEY = "zjFresh", KEEP = 10 * 60000, file = new URL("data.js", document.currentScript.src).href;
  const mark = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + "." + t.length; };
  const read = () => { try { const f = JSON.parse(localStorage.getItem(KEY)); return f && Date.now() - f.at < KEEP ? f : null; } catch { return null; } };
  const drop = () => { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
  let shown = JSON.stringify(window.SITE || null), local = false;
  const f = read();
  if (!f || f.site === shown) drop();
  else if (f.olds.includes(mark(shown))) { window.SITE = JSON.parse(f.site); shown = f.site; local = true; }

  /* what the published site holds right now */
  async function published() {
    const r = await fetch(file + "?v=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw r.status;
    const box = {}; new Function("window", await r.text())(box); return JSON.stringify(box.SITE);
  }
  function save(was, now) {
    const p = read(), olds = [...(p ? [...p.olds, mark(p.site)] : []), mark(was)].filter((x) => x !== mark(now)).slice(-12);
    try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), olds, site: now })); } catch { /* storage full: the edits still arrive in under a minute */ }
  }

  const page = document.documentElement, passive = /[?&](preview|embed)=1/.test(location.search) || /admin(\.html)?\/?$/.test(location.pathname) || location.protocol === "file:";
  if (!passive) {
    const SEEN = "zjSeen", seen = (() => { try { return JSON.parse(sessionStorage.getItem(SEEN)) || []; } catch { return []; } })();
    if (!seen.includes(mark(shown))) { seen.push(mark(shown)); try { sessionStorage.setItem(SEEN, JSON.stringify(seen.slice(-20))); } catch { /* storage blocked */ } }
    let typed = false, due = false, last = Date.now();
    page.addEventListener("input", (e) => { if (e.target.closest("form")) typed = true; });
    const update = () => { if (due && !typed && !document.querySelector("dialog[open]")) location.reload(); };
    document.addEventListener("visibilitychange", async () => {
      if (document.hidden) return;
      if (due) return update();
      if (Date.now() - last < 15000) return; last = Date.now();
      try { const t = await published(); if (t && t !== shown && !seen.includes(mark(t)) && !(read() || { olds: [] }).olds.includes(mark(t))) { due = true; update(); } } catch { /* offline: keep the page as it is */ }
    });
    addEventListener("storage", (e) => { if (e.key !== KEY || !e.newValue) return; const n = read(); if (n && n.site !== shown) { due = true; update(); } });
  }
  return { local, published, save };
})();
