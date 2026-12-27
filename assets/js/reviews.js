/* Reviews that trainees agreed to publish. They are kept in Zein's Google Sheet (tools/google-apps-script.gs)
   and read from there; the last list is remembered so it shows at once on the next visit. */
window.ZJ_REVIEWS = (() => {
  const KEY = "zjReviews", url = () => ((window.SITE || {}).contact || {}).reviewsUrl || null;
  const valid = (u) => /^https:\/\/script\.google\.com\/[\w\/.-]+\/exec$/.test(u || "");
  const clean = (l) => (Array.isArray(l) ? l : []).filter((r) => r && r.name && r.text).map((r) => ({ id: String(r.id || ""), name: String(r.name), training: String(r.training || ""), tid: String(r.tid || ""), rating: Math.min(5, Math.max(0, Math.round(+r.rating) || 0)), text: String(r.text), at: String(r.at || "") }));
  const cached = (u = url()) => { try { const c = JSON.parse(localStorage.getItem(KEY)); return c && c.url === u ? clean(c.list) : []; } catch { return []; } };
  const keep = (u, list) => { try { localStorage.setItem(KEY, JSON.stringify({ url: u, list })); } catch { /* storage blocked */ } };
  async function ask(u, o = {}) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20000);
    try { const r = await fetch(u, { ...o, signal: stop.signal }); if (!r.ok) throw new Error("http"); return await r.json(); } finally { clearTimeout(t); }
  }
  async function load(u = url()) {
    if (!valid(u)) return [];
    const j = await ask(u + "?reviews=1"); if (!j.ok || !Array.isArray(j.reviews)) throw new Error("reply");
    const list = clean(j.reviews); keep(u, list); return list;
  }
  async function send(data, u = url()) {
    const j = await ask(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) });
    if (j.ok && j.shown && j.review) keep(u, [...clean([j.review]), ...cached(u)]);
    return j;
  }
  return { url, valid, cached, load, send };
})();
