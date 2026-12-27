/* Review page: a past trainee writes feedback; it is sent to Zein the same way as
   registration requests (form link, WhatsApp or email). When the review link is connected in the dashboard
   and the trainee agrees, it is shown on the site as soon as it is sent. */
(() => {
  "use strict";
  const S = window.SITE || {}, C = S.contact || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const EN = !!(window.ZJ_I18N && window.ZJ_I18N.EN);
  const waUrl = C.whatsapp ? `https://wa.me/${String(C.whatsapp).replace(/\D/g, "")}` : null;

  $("[data-trainings]").innerHTML = `<option value="">${EN ? "Choose a training" : "اختر التدريب"}</option>` +
    (S.trainings || []).filter((t) => !t.hidden).map((t) => `<option data-id="${esc(t.id)}">${esc(t.ar)}</option>`).join("") +
    `<option>${EN ? "Consulting session" : "جلسة استشارية"}</option><option>${EN ? "Corporate training" : "تدريب لمؤسسة"}</option>`;

  const form = $("#form-review"), R = window.ZJ_REVIEWS, AUTO = R.valid(R.url());
  $("#publishNote").hidden = !AUTO;
  const WHY = EN ? { link: "Please remove links from your name or feedback.", short: "Please write at least 10 characters.", long: "Please keep your feedback under 700 characters.", name: "Please check your name.", busy: "Many reviews arrived just now. Please try again in an hour." }
    : { link: "احذف الروابط من الاسم أو الرأي، ثم أرسله.", short: "اكتب 10 أحرف على الأقل.", long: "اختصر رأيك إلى 700 حرف.", name: "تأكد من كتابة الاسم.", busy: "وصلت آراء كثيرة قبل قليل. حاول بعد ساعة." };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = $(".form__msg", form); msg.className = "form__msg"; msg.textContent = "";
    $$(".err", form).forEach((x) => x.remove()); $$(".is-bad", form).forEach((x) => x.classList.remove("is-bad"));
    let bad = null;
    $$("input, select, textarea", form).forEach((el) => {
      if (el.checkValidity()) return;
      const wrap = el.closest(".f, .check"); if (!wrap || wrap.classList.contains("is-bad")) { bad = bad || el; return; }
      wrap.classList.add("is-bad");
      const m = document.createElement("span"); m.className = "err"; m.textContent = el.validity.tooShort ? WHY.short : EN ? "This field is required." : "هذا الحقل مطلوب."; wrap.append(m);
      bad = bad || el;
    });
    if (bad) { bad.focus(); msg.className = "form__msg bad"; msg.textContent = "أكمل الحقول المحددة بالأحمر."; return; }

    const data = Object.fromEntries(new FormData(form).entries()), trap = data.website; delete data.website;
    if (!data["الموافقة على النشر"]) data["الموافقة على النشر"] = "لا";
    data["نوع الطلب"] = "رأي متدرب";
    const text = "رأي متدرب\n" + Object.entries(data).filter(([k, v]) => v && k !== "نوع الطلب").map(([k, v]) => `${k}: ${k === "التقييم" ? "★".repeat(+v) + ` (${v}/5)` : v}`).join("\n");

    if (AUTO) {
      const b = $("[type=submit]", form), was = b.textContent, tid = $("[data-trainings]").selectedOptions[0].dataset.id;
      b.disabled = true; b.textContent = EN ? "Sending…" : "جارٍ الإرسال…";
      try {
        const j = await R.send({ ...data, "معرّف التدريب": tid || "", website: trap });
        if (!j.ok) { msg.className = "form__msg bad"; msg.textContent = WHY[j.error] || (EN ? "It didn't go through. Please try again." : "لم يصل الرأي. حاول مرة أخرى."); return; }
        form.reset(); msg.className = "form__msg ok";
        msg.textContent = j.shown ? (EN ? "Thank you! Your feedback is on the site now. " : "شكراً لك! رأيك ظاهر الآن على الموقع. ") : (EN ? "Thank you! Your feedback was received." : "شكراً لك! وصلني رأيك.");
        if (j.shown) { const a = document.createElement("a"); a.href = "../#testimonials"; a.target = "_blank"; a.rel = "noopener"; a.textContent = EN ? "See it on the site" : "شاهد رأيك على الموقع"; msg.append(a); }
      } catch { msg.className = "form__msg bad"; msg.textContent = EN ? "It didn't go through. Check your connection and try again." : "لم يصل الرأي. تأكد من الإنترنت وحاول مرة أخرى."; }
      finally { b.disabled = false; b.textContent = was; }
      return;
    }
    if (C.formEndpoint) {
      try {
        const gas = /script\.google(usercontent)?\.com/.test(C.formEndpoint);
        const r = await fetch(C.formEndpoint, gas ? { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) }
          : { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(data) });
        if (!r.ok) throw 0;
        form.reset(); msg.className = "form__msg ok"; msg.textContent = EN ? "Thank you! Your feedback was received." : "شكراً لك! وصلني رأيك.";
      } catch { msg.className = "form__msg bad"; msg.textContent = EN ? "It didn't go through. Please try again." : "لم يصل الرأي. حاول مرة أخرى."; }
      return;
    }
    if (waUrl) {
      window.open(`${waUrl}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      msg.className = "form__msg ok"; msg.textContent = EN ? "We opened WhatsApp with your feedback. Press send there to finish. Thank you!" : "فتحنا واتساب ومعه رأيك. اضغط إرسال هناك. شكراً لك!";
    } else if (C.email) {
      location.href = `mailto:${C.email}?subject=${encodeURIComponent("رأي متدرب")}&body=${encodeURIComponent(text)}`;
    }
  });
})();
