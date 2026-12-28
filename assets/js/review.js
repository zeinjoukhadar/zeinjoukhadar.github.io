/* Review page: a past trainee writes feedback and sends it to Zein on WhatsApp (or by email).
   She copies the message into her dashboard and decides there whether it goes on the site. */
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

  if (document.documentElement.classList.contains("only-review")) { const l = $(".reg__brand"); l.removeAttribute("href"); l.removeAttribute("aria-label"); $(".reg__home").remove(); }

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
    const wrong = ZJ_REVIEW.check(data["الاسم"], data["الرأي"]);
    if (wrong) {      // repeated letters, numbers or random typing
      const el = $(wrong === "name" ? '[name="الاسم"]' : '[name="الرأي"]', form), wrap = el.closest(".f"), m = document.createElement("span");
      wrap.classList.add("is-bad"); m.className = "err"; m.textContent = wrong === "name" ? (EN ? "Please write your real name, in letters only." : "اكتب اسمك الحقيقي بالأحرف فقط.") : EN ? "Please write a clear sentence about the training. Repeated letters, numbers or random typing can't be sent." : "اكتب جملة واضحة عن التدريب. لا نقبل الأحرف المكررة أو الأرقام أو الكلام غير المفهوم.";
      wrap.append(m); el.focus(); return;
    }
    const text = ZJ_REVIEW.make({ name: data["الاسم"], training: data["التدريب"], rating: +data["التقييم"], text: data["الرأي"], agreed: data["الموافقة على النشر"] === "نعم" });

    window.ZJ_STATS?.hit("review");
    if (waUrl) {
      window.open(`${waUrl}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      msg.className = "form__msg ok"; msg.textContent = EN ? "We opened WhatsApp with your feedback. Press send there to finish. Thank you!" : "فتحنا واتساب ومعه رأيك. اضغط إرسال هناك. شكراً لك!";
    } else if (C.email) {
      location.href = `mailto:${C.email}?subject=${encodeURIComponent("رأي متدرب")}&body=${encodeURIComponent(text)}`;
    }
  });
})();
