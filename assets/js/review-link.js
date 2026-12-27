/* A trainee's review travels to the dashboard inside a link, because the site has no server to keep it on.
   review/ writes the link into the message sent to Zein; admin.html reads it and lets her accept or refuse. */
window.ZJ_REVIEW = (() => {
  /* Arabic letters take one byte instead of two, so the link stays short */
  const pack = (s) => {
    const b = [];
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c < 0x80) b.push(c); else if (c >= 0x600 && c < 0x670) b.push(c - 0x580); else b.push(255, c >> 8, c & 255); }
    return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const unpack = (t) => {
    const b = atob(t.replace(/-/g, "+").replace(/_/g, "/")); let s = "";
    for (let i = 0; i < b.length; i++) { const c = b.charCodeAt(i); if (c < 0x80) s += b[i]; else if (c === 255) { s += String.fromCharCode((b.charCodeAt(i + 1) << 8) | b.charCodeAt(i + 2)); i += 2; } else s += String.fromCharCode(c + 0x580); }
    return s;
  };
  const mark = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const text = (v, n) => String(v ?? "").trim().slice(0, n);

  /* anyone can write such a link by hand, so everything in it is checked and nothing is accepted by itself */
  function clean([v, ok, rating, tid, training, name, words, at]) {
    const r = { name: text(name, 60), training: text(training, 120), tid: /^[\w-]{1,60}$/.test(tid) ? tid : "", rating: Math.round(+rating), text: text(words, 700), agreed: ok === 1, at: /^\d{4}-\d\d-\d\d$/.test(at) ? at : "" };
    if (v !== 1 || !r.name || !r.text || !(r.rating >= 1 && r.rating <= 5)) return null;
    r.id = "r" + mark(r.name + "\n" + r.text); return r;
  }
  const make = (admin, r) => `${admin}#review=${pack(JSON.stringify([1, r.agreed ? 1 : 0, r.rating, r.tid, r.training, r.name, r.text, r.at]))}`;
  /* every review found in a link, or in one or more pasted messages */
  const read = (t) => [...String(t).matchAll(/[#&]review=([\w-]+)/g)].map((m) => { try { return clean(JSON.parse(unpack(m[1]))); } catch { return null; } }).filter(Boolean);
  return { make, read };
})();
