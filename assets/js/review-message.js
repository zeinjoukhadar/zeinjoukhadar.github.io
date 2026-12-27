/* The WhatsApp message that carries a trainee's review. review/ writes it; Zein copies it into the dashboard,
   which reads it back. Both sides use this file, so the message is always understood. */
window.ZJ_REVIEW = (() => {
  const mark = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const cut = (v, n) => String(v ?? "").trim().slice(0, n);
  const make = (r) => `رأي متدرب\nالاسم: ${r.name}\nالتدريب: ${r.training}\nالتقييم: ${"★".repeat(r.rating)} (${r.rating}/5)\nالرأي: ${r.text}\nالموافقة على النشر: ${r.agreed ? "نعم" : "لا"}`;

  /* every review found in the pasted text: one message, or several copied together */
  function read(t) {
    const text = String(t).replace(/\r\n?/g, "\n").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");      // marks WhatsApp adds around names and numbers
    return text.split(/رأي متدرب[^\S\n]*\n(?=\s*الاسم:)/).map((b) => {
      const m = b.match(/^[^\S\n]*الاسم:[^\S\n]*(.+)\n\s*التدريب:[^\S\n]*(.*)\n\s*التقييم:[^\n]*?([1-5])\s*\/\s*5[^\n]*\n\s*الرأي:\s*([\s\S]+)$/m); if (!m) return null;
      const end = [...m[4].matchAll(/\n\s*الموافقة على النشر:\s*(نعم|لا)/g)].pop();
      const r = { name: cut(m[1], 60), training: cut(m[2], 120), rating: +m[3], text: cut(end ? m[4].slice(0, end.index) : m[4], 700), agreed: !!end && end[1] === "نعم" };
      if (!r.name || !r.text) return null;
      r.id = "r" + mark(r.name + "\n" + r.text); return r;
    }).filter(Boolean);
  }
  return { make, read };
})();
