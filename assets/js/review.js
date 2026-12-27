/* Review page: a past trainee writes feedback and sends it to Zein on WhatsApp (or by email).
   The message ends with a link that opens the review in her dashboard, where she accepts or refuses it. */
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

  const form = $("#form-review"), SHORT = EN ? "Please write at least 10 characters." : "اكتب 10 أحرف على الأقل.";
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const msg = $(".form__msg", form); msg.className = "form__msg"; msg.textContent = "";
    $$(".err", form).forEach((x) => x.remove()); $$(".is-bad", form).forEach((x) => x.classList.remove("is-bad"));
    let bad = null;
    $$("input, select, textarea", form).forEach((el) => {
      if (el.checkValidity()) return;
      const wrap = el.closest(".f, .check"); if (!wrap || wrap.classList.contains("is-bad")) { bad = bad || el; return; }
      wrap.classList.add("is-bad");
      const m = document.createElement("span"); m.className = "err"; m.textContent = el.validity.tooShort ? SHORT : EN ? "This field is required." : "هذا الحقل مطلوب."; wrap.append(m);
      bad = bad || el;
    });
    if (bad) { bad.focus(); msg.className = "form__msg bad"; msg.textContent = "أكمل الحقول المحددة بالأحمر."; return; }

    const data = Object.fromEntries(new FormData(form).entries());
    if (!data["الموافقة على النشر"]) data["الموافقة على النشر"] = "لا";
    const now = new Date(), day = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
    const link = ZJ_REVIEW.make(new URL("../admin.html", location.href.replace(/[?#].*$/, "")).href, { agreed: data["الموافقة على النشر"] === "نعم", rating: +data["التقييم"], tid: $("[data-trainings]").selectedOptions[0].dataset.id || "", training: data["التدريب"], name: data["الاسم"], text: data["الرأي"], at: day });
    const text = "رأي متدرب\n" + Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k}: ${k === "التقييم" ? "★".repeat(+v) + ` (${v}/5)` : v}`).join("\n") + `\n\nرابط خاص بزين لمراجعة الرأي:\n${link}`;

    if (waUrl) {
      window.open(`${waUrl}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      msg.className = "form__msg ok"; msg.textContent = EN ? "We opened WhatsApp with your feedback. Press send there to finish. Thank you!" : "فتحنا واتساب ومعه رأيك. اضغط إرسال هناك. شكراً لك!";
    } else if (C.email) {
      location.href = `mailto:${C.email}?subject=${encodeURIComponent("رأي متدرب")}&body=${encodeURIComponent(text)}`;
    }
  });
})();
