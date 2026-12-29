/* Zein Joukhadar — dashboard.
   Edits window.SITE (assets/js/data.js) and saves it to GitHub, which rebuilds the site. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* storage blocked */ } }
  };
  if (!window.SITE) { document.body.innerHTML = "<p style='padding:30px'>لم يُحمَّل ملف المحتوى. حدّثي الصفحة.</p>"; return; }

  const Z = window.ZJP;
  const normalize = (o) => {
    const s = clone(o);
    s.pricing = s.pricing || { currency: "USD", rate: null };
    s.texts = s.texts || {}; s.contact = s.contact || {};
    ["testimonials", "gallery", "partners", "faq", "stats", "expertise"].forEach((k) => { s[k] = s[k] || []; });
    delete s.reviewsHidden;
    return s;
  };
  let liveRaw = JSON.stringify(window.SITE);      // what the site had when this page loaded
  let S = normalize(window.SITE);
  let base = JSON.stringify(S);
  const isDirty = () => JSON.stringify(S) !== base;

  /* the address of the site, whether this page is opened as /admin or /admin.html */
  const BASE = location.href.replace(/[#?].*$/, "").replace(/admin(\.html)?\/?$/, "");
  const DRAFT = "zjAdminDraft2", CFG = "zjAdmin";

  /* ---------- state, drafts, messages ---------- */
  let saveT = 0;
  function touched() {
    refreshState();
    clearTimeout(saveT);
    saveT = setTimeout(() => { if (isDirty()) store.set(DRAFT, { base: liveRaw, data: S }); else store.del(DRAFT); }, 300);
  }
  function refreshState() {
    const d = isDirty(), el = $("#state");
    el.classList.toggle("is-dirty", d);
    $("span", el).textContent = d ? "لديكِ تعديلات لم تُنشر" : "كل التعديلات منشورة";
    $("#discardBtn").hidden = !d;
    $("#publishBtn").disabled = !d;
  }
  let leaving = false;
  addEventListener("beforeunload", (e) => { if (!leaving && isDirty()) { store.set(DRAFT, { base: liveRaw, data: S }); e.preventDefault(); } });

  let toastT = 0;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 2400); }
  function say(html, kind = "") { const m = $("#msg"); m.hidden = !html; m.className = "msg " + kind; m.innerHTML = html || ""; if (html) scrollTo({ top: 0, behavior: "smooth" }); }
  function copy(t) {
    const manual = () => prompt("انسخي الرابط:", t);
    if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(t).then(() => toast("تم نسخ الرابط"), manual); else manual();
  }

  /* ---------- binding: every input knows its place in the content ---------- */
  const get = (path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), S);
  function set(path, val) {
    const keys = path.split("."); let o = S;
    keys.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {}; o = o[k]; });
    o[keys[keys.length - 1]] = val;
  }
  function field(label, path, o = {}) {
    const v = get(path), t = o.type || "text", at = `data-path="${path}" data-type="${t}"`;
    const cls = "f" + (o.wide ? " f--wide" : ""), help = o.help ? `<small>${o.help}</small>` : "";
    if (t === "check") return `<label class="check${o.wide ? " f--wide" : ""}"><input type="checkbox" ${at} ${v ? "checked" : ""}><span>${label}</span></label>`;
    if (t === "select") return `<label class="${cls}">${label}<select ${at}>${o.options.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>${help}</label>`;
    if (t === "lines" || t === "area") {
      const text = t === "lines" ? (v || []).join("\n") : v ?? "";
      const rows = o.rows || Math.min(14, Math.max(2, t === "lines" ? (v || []).length + 1 : Math.ceil(String(text).length / 75) + 1));
      return `<label class="${cls}">${label}<textarea dir="auto" ${at} rows="${rows}">${esc(text)}</textarea>${help || (t === "lines" ? "<small>كل سطر بند مستقل.</small>" : "")}</label>`;
    }
    const type = t === "num" ? "number" : t === "date" ? "date" : "text";
    return `<label class="${cls}">${label}<input type="${type}" ${at} value="${esc(v ?? "")}" ${type === "number" ? 'min="0" step="any" inputmode="decimal"' : `dir="${o.ltr ? "ltr" : "auto"}"`} placeholder="${esc(o.ph || "")}">${help}</label>`;
  }
  document.addEventListener("input", (e) => {
    const el = e.target.closest("[data-path]"); if (!el) return;
    const t = el.dataset.type, p = el.dataset.path;
    let v = el.value;
    if (t === "check") v = el.checked;
    else if (t === "num") v = el.value === "" ? null : Math.max(0, Number(el.value));
    else if (t === "lines") v = el.value.split("\n").map((x) => x.trim()).filter(Boolean);
    else if (t === "date" || t === "null") v = el.value.trim() || null;
    set(p, v); if (/^testimonials\.\d+\.training$/.test(p)) delete S.testimonials[+p.split(".")[1]].tid;   // her own words replace the linked training
    touched();
    if (/^trainings\.\d+\.ar$/.test(p)) $("#drawerTitle").textContent = v || "تدريب بدون اسم";
    if (p === "pricing.currency") render();
  });

  /* ---------- registration state: one simple choice instead of status + lock ---------- */
  const STATES = [["soon", "قريباً"], ["open", "التسجيل مفتوح"], ["locked", "التسجيل مقفل"], ["full", "اكتمل العدد"], ["request", "حسب الطلب"], ["done", "انتهى"]];
  const stateOf = (t) => (t.locked ? "locked" : t.status || "soon");
  const stateSelect = (t, i) => `<select class="st" data-state="${i}" data-s="${stateOf(t)}" aria-label="حالة ${esc(t.ar)}">${STATES.map(([k, l]) => `<option value="${k}" ${k === stateOf(t) ? "selected" : ""}>${l}</option>`).join("")}</select>`;
  document.addEventListener("change", (e) => {
    const el = e.target.closest("[data-state]"); if (!el) return;
    const i = +el.dataset.state, t = S.trainings[i];
    if (el.value === "locked") t.locked = true; else { t.locked = false; t.status = el.value; }
    el.dataset.s = el.value; touched();
    if (el.value === "open" && !t.date) {
      if (!$("#drawer").open) openDrawer(i);
      const d = $(`[data-path="trainings.${i}.date"]`); if (d) d.focus();
      toast("اختاري تاريخ البداية ليظهر في «التدريبات القادمة»");
    }
  });

  /* ---------- pages ---------- */
  const trackName = (id) => (S.tracks.find((x) => x.id === id) || {}).ar || "";
  const syp = () => S.pricing.currency === "SYP";
  const filter = { q: "", track: "" };
  const head = (t, p, extra = "") => `<div class="head"><div><h1>${t}</h1><p>${p}</p></div>${extra}</div>`;
  const group = (title, body, open) => `<details class="panel" ${open ? "open" : ""}><summary>${title}</summary><div>${body}</div></details>`;
  const V = {};

  /* the page where trainees write their review. Until the site is launched it is a separate copy at another address,
     so the link does not lead to the site. After the launch: BASE + "review/" */
  const REVIEW = "https://wissamdawalibi586-source.github.io/zein-review/";
  const reviewText = () => `مرحباً، شكراً لحضورك التدريب معي. يسعدني أن تشاركني رأيك من هذا الرابط، ولن يأخذ أكثر من دقيقة:\n${REVIEW}`;
  const reviewLink = () => `<div class="link link--one"><code>${esc(REVIEW)}</code></div>
    <div class="actions"><button class="btn btn--main" type="button" data-copy="${esc(REVIEW)}">نسخ رابط التقييم</button><a class="btn" href="https://wa.me/?text=${encodeURIComponent(reviewText())}" target="_blank" rel="noopener">إرساله على واتساب</a><a class="btn" href="${esc(REVIEW)}" target="_blank" rel="noopener">فتح الصفحة</a></div>`;

  /* ---------- photos ----------
     A chosen photo is made smaller, kept in this browser (photo-store.js) and uploaded with «نشر التعديلات».
     Drawing it again also drops hidden data such as the place where it was taken. */
  const P = window.ZJ_PHOTOS, DIR = "assets/gallery/";
  const refs = (o) => [...new Set(JSON.stringify(o || {}).match(/assets\/gallery\/[\w.-]+/g) || [])];
  const CONSENT = "انشري فقط صوراً وافق الأشخاص الظاهرون فيها على نشرها.";
  function pickFiles(many) {
    return new Promise((ok) => {
      const el = document.createElement("input"); el.type = "file"; el.accept = "image/jpeg,image/png,image/webp"; el.multiple = many; el.hidden = true;
      const end = () => { ok([...el.files]); el.remove(); };
      el.addEventListener("change", end); el.addEventListener("cancel", end);
      document.body.append(el); el.click();
    });
  }
  async function shrink(file) {
    const url = URL.createObjectURL(file), im = new Image();
    try {
      im.src = url; await im.decode();
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const to = (type) => new Promise((ok) => c.toBlob(ok, type, .82));
      let b = await to("image/webp"); if (!b || b.type !== "image/webp") b = await to("image/jpeg");   // Safari cannot write webp
      if (!b) throw new Error("no image");
      const src = `${DIR}u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}.${b.type === "image/webp" ? "webp" : "jpg"}`;
      await P.put(src, b);
      return { src, wide: c.width / c.height >= 1.2 };
    } finally { URL.revokeObjectURL(url); }
  }
  async function takePhotos(many) {
    const files = await pickFiles(many), out = [], bad = [];
    if (files.length) toast("جارٍ تجهيز الصور…");
    for (const f of files) { try { out.push(await shrink(f)); } catch { bad.push(f.name); } }
    if (bad.length) alert(`لم نستطع فتح: ${bad.join("، ")}. اختاري صورة من نوع JPG أو PNG.`);
    return out;
  }
  async function photoAction(b) {
    const k = b.dataset.photo, item = S.gallery[+b.dataset.i], t = S.trainings[cur];
    if (k === "add") { const got = await takePhotos(true); if (!got.length) return; got.forEach((p) => S.gallery.push({ src: p.src, title: "", ...(p.wide ? { wide: true } : {}) })); touched(); render(true); toast(got.length > 1 ? "أُضيفت الصور. اكتبي وصفها ثم انشري" : "أُضيفت الصورة. اكتبي وصفها ثم انشري"); return; }
    if (k === "swap") { const [p] = await takePhotos(false); if (!p) return; item.src = p.src; if (p.wide) item.wide = true; else delete item.wide; touched(); render(true); toast("استُبدلت الصورة. راجعي وصفها ثم انشري"); return; }
    if (k === "training") { const [p] = await takePhotos(false); if (!p) return; t.photo = p.src; }
    if (k === "untraining") { if (!confirm("إزالة صورة هذا التدريب؟")) return; delete t.photo; }
    touched(); $("#trPhoto").innerHTML = trainingPhoto(t);
  }
  const trainingPhoto = (t) => `<h2>صورة التدريب</h2><p class="hint">اختيارية. تظهر في أعلى نافذة تفاصيل التدريب على الموقع. ${CONSENT}</p>
    ${t.photo ? `<img class="trphoto" src="${esc(t.photo)}" alt="صورة التدريب الحالية">` : ""}
    <div class="actions"><button class="btn" type="button" data-photo="training">${t.photo ? "استبدال الصورة" : "إضافة صورة"}</button>${t.photo ? `<button class="btn btn--danger" type="button" data-photo="untraining">إزالة الصورة</button>` : ""}</div>`;

  V.home = () => {
    const shown = S.trainings.filter((t) => !t.hidden);
    const link = (n, u) => `<div class="link"><b>${n}</b><code>${esc(u)}</code><button class="btn" type="button" data-copy="${esc(u)}">نسخ</button></div>`;
    return head("أهلاً زين", "من هنا تعدّلين محتوى موقعك. عدّلي ما تريدين، عاينيه، ثم انشريه.") +
      (TOKEN ? (LOCK ? "" : `<section class="panel"><h2>احمي اللوحة بكلمة سر</h2><p class="hint">حالياً يستطيع أي شخص يعرف الرابط أن يفتح اللوحة، لكنه لا يستطيع النشر.</p><button class="btn btn--main" type="button" data-go="settings">تعيين كلمة السر</button></section><div style="height:16px"></div>`) : `<section class="panel"><h2>خطوة أولى قبل النشر</h2><p class="hint">اربطي اللوحة بحسابك على GitHub مرة واحدة على هذا الجهاز، وبعدها يعمل زر «نشر التعديلات».</p><button class="btn btn--main" type="button" data-go="settings">ربط اللوحة</button></section><div style="height:16px"></div>`) +
      `<div id="homeWaiting">${homeWaiting()}</div><div class="facts"><div><b>${shown.length}</b><span>تدريباً على الموقع</span></div><div><b>${shown.filter((t) => stateOf(t) === "open").length}</b><span>التسجيل مفتوح</span></div><div><b>${S.testimonials.length}</b><span>آراء متدربين</span></div></div>
      <section class="panel"><h2>روابط للمشاركة</h2><p class="hint">انسخي الرابط وأرسليه، أو ضعيه في البايو على إنستغرام.</p>
        ${link("الموقع", BASE)}${link("صفحة التسجيل", BASE + "register/")}${link("حجز استشارة", BASE + "register/?type=consult")}</section>
      <section class="panel"><h2>رابط التقييم للمتدربين</h2><p class="hint">أرسليه بعد كل تدريب. يكتب المتدرب رأيه ويختار عدد النجوم، فيصلك على واتساب. انسخي الرسالة والصقيها في «الآراء والأرقام والصور» لتقرري إن كان سيظهر على الموقع.</p>${reviewLink()}</section>
      <section class="panel"><h2>تحتاجين مساعدة؟</h2><p class="hint">الدليل يشرح كل مهمة خطوة بخطوة: تغيير سعر، فتح التسجيل، إضافة تدريب أو رأي أو صورة.</p><button class="btn" type="button" data-go="guide">فتح دليل الاستخدام</button></section>`;
  };

  function rows() {
    const list = S.trainings.map((t, i) => [t, i]).filter(([t]) => (!filter.track || t.track === filter.track) && (!filter.q || `${t.ar} ${t.en}`.toLowerCase().includes(filter.q)));
    if (!list.length) return `<div class="none">لا يوجد تدريب بهذا الاسم. جرّبي كلمة أخرى.</div>`;
    return `<div class="row row--head"><span>التدريب</span><span>سعر المقعد</span><span>سعر الخاص</span><span>حالة التسجيل</span><span style="width:74px"></span></div>` +
      list.map(([t, i]) => `<div class="row ${t.hidden ? "is-hidden" : ""}"><div><b>${esc(t.ar)}</b><small>${t.hidden ? "مخفي عن الموقع" : esc(trackName(t.track))}${t.status === "open" && t.seatsLeft != null ? `، بقي ${t.seatsLeft} من ${t.seatsTotal || 20}` : ""}</small></div><span><bdi>${Z.fmt(t, "group", S)}</bdi></span><span><bdi>${Z.fmt(t, "private", S)}</bdi></span>${stateSelect(t, i)}<button class="btn" type="button" data-edit="${i}">تعديل</button></div>`).join("");
  }
  V.trainings = () => head("التدريبات", "غيّري حالة التسجيل من القائمة مباشرة، واضغطي «تعديل» لتغيير السعر أو الموعد أو النصوص.", `<button class="btn btn--main" type="button" data-add="training">إضافة تدريب</button>`) + `
    <div class="bar"><input type="search" id="q" placeholder="ابحثي عن تدريب" aria-label="ابحثي عن تدريب" value="${esc(filter.q)}">
      <select id="ft" aria-label="المسار"><option value="">كل المسارات</option>${S.tracks.map((x) => `<option value="${esc(x.id)}" ${x.id === filter.track ? "selected" : ""}>${esc(x.ar)}</option>`).join("")}</select></div>
    <div class="list" id="rows">${rows()}</div>
    <div style="height:16px"></div>
    <section class="panel"><h2>عملة الأسعار</h2><p class="hint">تنطبق على كل التدريبات والباقات.</p><div class="grid">
      ${field("العملة", "pricing.currency", { type: "select", options: [["USD", "دولار أمريكي"], ["SYP", "ليرة سورية"]] })}
      ${syp() ? field("سعر الدولار بالليرة", "pricing.rate", { type: "num", help: "اختياري. نحسب به سعر أي تدريب لم تكتبي له سعراً بالليرة." }) : ""}</div></section>
    <section class="panel"><h2>قفل التسجيل دفعة واحدة</h2><p class="hint">مفيد وقت الإجازة. تبقى التدريبات ظاهرة ويتوقف استقبال الطلبات.</p><div class="actions" style="margin-top:0"><button class="btn" type="button" data-lockall="1">قفل كل التدريبات</button><button class="btn" type="button" data-lockall="0">إلغاء القفل عن الكل</button></div></section>`;

  function drawerHTML(i) {
    const t = S.trainings[i], p = `trainings.${i}.`;
    return `
      <section class="panel"><h2>السعر</h2><div class="grid" style="margin-top:12px">
        ${syp() ? field("المقعد الجماعي (ليرة)", p + "groupSyp", { type: "num", ph: S.pricing.rate ? Z.fmt({ group: t.group }, "group", S) : "" }) + field("التدريب الخاص (ليرة)", p + "privateSyp", { type: "num", ph: S.pricing.rate ? Z.fmt({ private: t.private }, "private", S) : "" })
        : field("المقعد الجماعي (دولار)", p + "group", { type: "num" }) + field("التدريب الخاص (دولار)", p + "private", { type: "num" })}</div></section>
      <section class="panel"><h2>التسجيل والموعد</h2><div class="grid" style="margin-top:12px">
        <label class="f">حالة التسجيل${stateSelect(t, i)}</label>
        ${field("تاريخ البداية", p + "date", { type: "date" })}
        ${field("عدد الساعات", p + "hours", { type: "num" })}${field("عدد الجلسات", p + "sessions", { type: "num" })}
        ${field("المقاعد كلها", p + "seatsTotal", { type: "num", ph: "20" })}${field("المقاعد المتبقية", p + "seatsLeft", { type: "num" })}
        <p class="hint f--wide">يظهر عدد المقاعد على الموقع عندما يكون التسجيل مفتوحاً. اتركي «المتبقية» فارغة لإخفائه، واكتبي 0 عند اكتمال العدد.</p></div></section>
      <section class="panel" id="trPhoto">${trainingPhoto(t)}</section>
      <section class="panel"><h2>النصوص</h2><div class="grid" style="margin-top:12px">
        ${field("الاسم بالعربي", p + "ar")}${field("الاسم بالإنجليزي", p + "en", { ltr: true })}
        ${field("المسار", p + "track", { type: "select", wide: true, options: S.tracks.map((x) => [x.id, x.ar]) })}
        ${field("نبذة", p + "about", { type: "area", wide: true })}${field("لمن هذا التدريب؟", p + "audience", { type: "area", wide: true })}
        ${field("المحاور", p + "topics", { type: "lines", wide: true })}${field("المخرجات", p + "outcomes", { type: "lines", wide: true })}
        ${field("المتطلبات", p + "req", { type: "area", wide: true })}</div></section>
      <section class="panel"><h2>خيارات</h2><div style="display:grid;gap:12px;margin-top:12px">
        ${field("إخفاء التدريب من الموقع", p + "hidden", { type: "check" })}${field("إبراز البطاقة باللون الكحلي", p + "featured", { type: "check" })}</div>
        <div class="actions"><button class="btn" type="button" data-copy="${esc(BASE + "register/?training=" + encodeURIComponent(t.id))}">نسخ رابط التسجيل</button>
          <button class="btn" type="button" data-move="-1" ${i ? "" : "disabled"}>تقديم في الترتيب</button><button class="btn" type="button" data-move="1" ${i < S.trainings.length - 1 ? "" : "disabled"}>تأخير في الترتيب</button>
          <button class="btn" type="button" data-dup>نسخ التدريب</button><button class="btn btn--danger" type="button" data-del="training">حذف التدريب</button></div></section>`;
  }
  let cur = -1;
  function openDrawer(i) {
    cur = i; $("#drawerTitle").textContent = S.trainings[i].ar || "تدريب بدون اسم"; $("#drawerBody").innerHTML = drawerHTML(i);
    const d = $("#drawer"); if (!d.open) d.showModal(); d.scrollTop = 0;
  }
  $("#drawer").addEventListener("close", () => { cur = -1; $("#drawerBody").innerHTML = ""; render(true); });
  $("#drawer").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

  V.consulting = () => head("الاستشارات والمؤسسات", "باقات الاستشارة ومجالاتها، وتدريبات الشركات.") +
    S.consulting.packages.map((p, i) => group("باقة " + esc(p.id), `<div class="grid">
      ${syp() ? field("السعر (ليرة)", `consulting.packages.${i}.priceSyp`, { type: "num" }) : field("السعر (دولار)", `consulting.packages.${i}.price`, { type: "num" })}
      ${field("الجلسات والمدة", `consulting.packages.${i}.sessions`)}${field("وصف قصير", `consulting.packages.${i}.sub`, { wide: true })}
      ${field("ماذا تشمل الباقة", `consulting.packages.${i}.items`, { type: "lines", wide: true })}
      ${field("إبراز الباقة باللون الأزرق", `consulting.packages.${i}.featured`, { type: "check", wide: true })}</div>`, i === 0)).join("") +
    group("مجالات الاستشارة", `<div class="grid">${field("المجالات", "consulting.areas", { type: "lines", wide: true })}</div>`) +
    group("تدريبات المؤسسات", `<div class="grid">${field("المجالات التدريبية", "corporate.areas", { type: "lines", wide: true })}${field("خطوات العمل بالترتيب", "corporate.steps", { type: "lines", wide: true })}</div>`);

  const GO = [["#programs", "التدريبات"], ["#consulting", "الاستشارات"], ["#corporate", "المؤسسات"], ["#contact", "التسجيل والتواصل"], ["#about", "من أنا"]];
  const hero = (i) => `<div class="grid">${field("العنوان الكبير", `texts.hero.${i}.title`, { type: "lines", rows: 3, wide: true, help: "ثلاثة أسطر قصيرة، كل سطر جملة." })}
    ${field("النص تحت العنوان", `texts.hero.${i}.lead`, { type: "area", wide: true })}${field("السطر الصغير فوق العنوان", `texts.hero.${i}.role`, { wide: true })}
    ${[0, 1, 2].map((k) => field(`الرقم ${k + 1}`, `texts.hero.${i}.facts.${k}.0`) + field("وصفه", `texts.hero.${i}.facts.${k}.1`)).join("")}
    ${[["primary", "الزر الأول"], ["secondary", "الزر الثاني"]].map(([b, l]) => field(l, `texts.hero.${i}.${b}.0`) + field("ينقل إلى", `texts.hero.${i}.${b}.1`, { type: "select", options: GO })).join("")}</div>`;
  V.texts = () => head("نصوص الموقع", "افتحي القسم الذي تريدين تعديله.") +
    group("الواجهة: الرسالة الأولى", hero(0), true) + group("الواجهة: الرسالة الثانية (بعد حركة اللوغو)", hero(1)) +
    group("من أنا", `<div class="grid">${[["aboutBio1", "الفقرة الأولى"], ["aboutBio2", "الفقرة الثانية"], ["aboutQuote", "الاقتباس"], ["vision", "رؤيتي"], ["mission", "رسالتي"]].map(([k, l]) => field(l, "texts." + k, { type: "area", wide: true })).join("")}</div>`) +
    group("المسارات التدريبية", S.tracks.map((t, i) => `<div class="item grid">${field("الاسم بالعربي", `tracks.${i}.ar`)}${field("الاسم بالإنجليزي", `tracks.${i}.en`, { ltr: true })}${field("الوصف", `tracks.${i}.text`, { type: "area", wide: true })}</div>`).join("")) +
    group("الأسئلة الشائعة", S.faq.map((q, i) => `<div class="item"><div class="grid">${field("السؤال", `faq.${i}.0`, { wide: true })}${field("الجواب", `faq.${i}.1`, { type: "area", wide: true })}</div><button class="btn btn--danger" type="button" data-del="faq" data-i="${i}">حذف السؤال</button></div>`).join("") + `<div class="actions"><button class="btn" type="button" data-add="faq">إضافة سؤال</button></div>`) +
    group("نصوص أخرى", `<div class="grid">${field("الجملة الكبيرة تحت الشريط المتحرك", "texts.manifesto", { type: "area", wide: true })}${field("عنوان قسم التواصل", "texts.contactTitle", { wide: true })}${field("الجملة تحته", "texts.contactLead", { wide: true })}</div>`);

  /* ---------- reviews waiting for a decision ----------
     Zein pastes the WhatsApp message and the review waits here, on this device only. Adding it puts it in the
     content; it leaves the waiting list once it is published, so «تجاهل التعديلات» brings it back. */
  const Q = window.ZJ_REVIEW, INBOX = "zjInbox";
  let INB = store.get(INBOX); if (!Array.isArray(INB)) INB = [];
  const keepInbox = (l) => { INB = l; if (l.length) store.set(INBOX, l); else store.del(INBOX); };
  const accepted = (id, s = S) => (s.testimonials || []).some((t) => t.id === id);
  const waiting = () => INB.filter((r) => !accepted(r.id));
  const count = (n) => (n === 1 ? "رأي واحد ينتظر" : n === 2 ? "رأيان ينتظران" : n < 11 ? `${n} آراء تنتظر` : `${n} رأياً ينتظر`);
  function receive(t) {
    const got = Q.read(t); if (!got.length) return null;
    const add = got.filter((r) => !accepted(r.id));
    if (add.length) keepInbox([...add, ...INB].filter((r, i, l) => l.findIndex((x) => x.id === r.id) === i).slice(0, 200));
    return got;
  }
  function tellReceived(got) {
    if (!got) say("لم نجد رأياً في النص. انسخي رسالة واتساب كاملة، من «رأي متدرب» إلى آخرها.", "bad");
    else if (got.some((r) => !accepted(r.id))) say("وصل الرأي. اختاري الآن: «إضافة إلى الموقع» أو «رفض».", "ok");
    else say("هذا الرأي مضاف من قبل، وهو في «الآراء المضافة إلى الموقع».", "ok");
  }
  const trOf = (r) => { const n = r.training.toLowerCase(); return S.trainings.find((t) => [t.ar, t.en].some((x) => String(x || "").trim().toLowerCase() === n)); };
  const trName = (r) => (trOf(r) || {}).ar || r.training;      // Arabic, even when it was sent from the English page
  const waitRow = (r) => `<div class="item rev"><p><b><bdi>${esc(r.name)}</bdi></b> <span class="rev__s" role="img" aria-label="${r.rating} من 5">${"★".repeat(r.rating)}<i>${"★".repeat(5 - r.rating)}</i></span><small>${esc(trName(r))}</small></p><p dir="auto">${esc(r.text)}</p>
      ${Q.check(r.name, r.text) ? `<p class="rev__no">يبدو أن الاسم أو النص غير مفهوم. الأفضل رفض هذا الرأي.</p>` : ""}
      ${r.agreed ? "" : `<p class="rev__no">لم يوافق صاحب الرأي على نشره مع اسمه. اطلبي موافقته قبل أن تنشريه.</p>`}
      <div class="actions"><button class="btn btn--main" type="button" data-accept="${esc(r.id)}">إضافة إلى الموقع</button><button class="btn btn--danger" type="button" data-refuse="${esc(r.id)}">رفض</button></div></div>`;
  const waitList = () => waiting().map(waitRow).join("");
  const waitPanel = () => `<section class="panel"><h2>رأي جديد من واتساب</h2><p class="hint">انسخي رسالة الرأي من واتساب والصقيها هنا. يظهر الرأي تحتها، ثم تختارين: يُضاف إلى الموقع أو لا.</p>
      <label class="f">رسالة واتساب<textarea id="pasteBox" rows="4" dir="rtl" placeholder="رأي متدرب..."></textarea></label>
      <div class="actions"><button class="btn btn--main" type="button" id="pasteReview">عرض الرأي</button></div>
      <div id="waitList">${waitList()}</div></section>`;
  const homeWaiting = () => { const n = waiting().length; return n ? `<section class="panel panel--new"><h2>${count(n)} قرارك</h2><p class="hint">اقرئي الرأي، ثم اختاري إن كان سيظهر على الموقع.</p><button class="btn btn--main" type="button" data-go="proof">مراجعة الآراء</button></section>` : ""; };
  function decide(id, yes) {
    const r = INB.find((x) => x.id === id); if (!r) return;
    if (!yes) {
      if (!confirm(`رفض رأي «${r.name}»؟ لن يظهر على الموقع. تبقى رسالته في واتساب، ويمكنك لصقها مرة أخرى.`)) return;
      keepInbox(INB.filter((x) => x.id !== id)); render(true); toast("رُفض الرأي"); return;
    }
    if (Q.check(r.name, r.text) && !confirm(`رأي «${r.name}» يبدو غير مفهوم، وسيراه كل الزوار. هل تريدين إضافته رغم ذلك؟`)) return;
    if (!r.agreed && !confirm(`لم يوافق «${r.name}» على نشر رأيه مع اسمه عند الإرسال. هل أخذتِ موافقته بعد ذلك؟`)) return;
    const alone = !isDirty(), t = trOf(r);
    S.testimonials.unshift({ id: r.id, name: r.name, training: trName(r), ...(t ? { tid: t.id } : {}), rating: r.rating, text: r.text });
    touched(); render(true);
    /* with no other unpublished edits the review goes to the site at once */
    if (alone && TOKEN) publish(); else say(alone ? "أُضيف الرأي على هذا الجهاز. اضغطي «نشر التعديلات» ليظهر على الموقع." : "أُضيف الرأي. لديكِ تعديلات أخرى لم تُنشر، فراجعيها ثم اضغطي «نشر التعديلات» ليظهر الجميع على الموقع.");
  }
  const settleInbox = (site) => keepInbox(INB.filter((r) => !accepted(r.id, site)));
  /* pasting a full message is enough; the button is for text that was typed or dropped */
  document.addEventListener("paste", (e) => { if (e.target.id === "pasteBox") setTimeout(() => { const el = $("#pasteBox"), g = el && receive(el.value); if (g) { render(true); tellReceived(g); } }); });
  addEventListener("storage", (e) => {
    if (e.key !== INBOX) return; INB = store.get(INBOX) || [];
    if ($("#waitList")) $("#waitList").innerHTML = waitList(); if ($("#homeWaiting")) $("#homeWaiting").innerHTML = homeWaiting(); sideMenu();
  });

  V.proof = () => head("الآراء والأرقام والصور", "ما تتركينه فارغاً لا يظهر على الموقع.") + waitPanel() + proofPage();
  const proofPage = () => `
    <section class="panel"><h2>الآراء المضافة إلى الموقع</h2><p class="hint">${S.testimonials.length ? "تظهر في تبويب «الآراء». لإزالة رأي اضغطي «حذف الرأي»، ثم «نشر التعديلات»." : "لا توجد آراء بعد. يظهر في تبويب «الآراء» دعوة للمتدربين ليشاركوا رأيهم."}</p>
      ${S.testimonials.map((t, i) => `<div class="item"><div class="grid">${field("الاسم", `testimonials.${i}.name`)}${field("التدريب", `testimonials.${i}.training`)}
        ${field("الرأي", `testimonials.${i}.text`, { type: "area", wide: true })}
        <label class="f">التقييم<select data-rate="${i}">${[["", "بدون"], [5, "5 نجوم"], [4, "4 نجوم"], [3, "3 نجوم"], [2, "نجمتان"], [1, "نجمة"]].map(([k, l]) => `<option value="${k}" ${String(t.rating ?? "") === String(k) ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <button class="btn btn--danger" type="button" data-del="tst" data-i="${i}">حذف الرأي</button></div>`).join("")}
      <div class="actions"><button class="btn btn--main" type="button" data-add="tst">كتابة رأي يدوياً</button></div></section>
    <section class="panel"><h2>رابط التقييم للمتدربين</h2><p class="hint">أرسليه بعد كل تدريب.</p>${reviewLink()}</section>
    <section class="panel"><h2>خبرتك بالأرقام</h2><p class="hint">اكتبي أرقاماً فعلية فقط.</p><div class="grid">${S.stats.map((s, i) => field(esc(s.label), `stats.${i}.value`, { type: "num" })).join("")}</div></section>
    <section class="panel"><h2>الجهات والمجالات</h2><div class="grid" style="margin-top:12px">
      ${field("المجالات التدريبية", "expertise", { type: "lines", wide: true })}
      ${S.partners.some((x) => typeof x !== "string") ? "" : field("جهات تعاونتِ معها", "partners", { type: "lines", wide: true, help: "كل سطر جهة. اكتبي فقط الجهات التي وافقت على ذكر اسمها." })}</div></section>
    <section class="panel"><h2>صور التدريبات</h2><p class="hint">تظهر في قسم «من داخل التدريبات». نصغّر الصورة تلقائياً. ${CONSENT}</p>
      <div class="actions" style="margin:14px 0 20px"><button class="btn btn--main" type="button" data-photo="add">إضافة صور</button></div>
      ${S.gallery.map((x, i) => `<div class="item shot"><img src="${esc(x.src)}" alt=""><div><div class="grid">${field("وصف الصورة", `gallery.${i}.title`)}${field("الوصف بالإنجليزي (اختياري)", `gallery.${i}.en`, { ltr: true })}</div><div class="actions"><button class="btn" type="button" data-photo="swap" data-i="${i}">استبدال</button><button class="btn" type="button" data-shot="${i}" ${i ? "" : "disabled"}>تقديم</button><button class="btn btn--danger" type="button" data-del="shot" data-i="${i}">إزالة</button></div></div></div>`).join("") || `<p class="hint">لا توجد صور بعد.</p>`}</section>`;
  document.addEventListener("change", (e) => { const el = e.target.closest("[data-rate]"); if (el) { S.testimonials[+el.dataset.rate].rating = el.value ? +el.value : null; touched(); } });

  /* ---------- statistics (counts.js) ---------- */
  const T = window.ZJ_STATS, KEPT = "zjStats";
  let NUM = (store.get(KEPT) || {}).num || null, numAt = 0, numBusy = false, numBad = false;
  const visitsTxt = (n) => (n === 1 ? "زيارة واحدة" : n === 2 ? "زيارتان" : n > 2 && n < 11 ? `${n} زيارات` : `${n} زيارة`);
  const dayName = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("ar-SY-u-nu-latn", { day: "numeric", month: "long", timeZone: "UTC" });
  function dayList() {      // the last 30 days, never before counting began
    const out = [], now = Date.parse(T.day() + "T12:00:00Z");
    for (let i = 29; i >= 0; i--) { const d = new Date(now - i * 864e5).toISOString().slice(0, 10); if (d >= T.START) out.push(d); }
    return out;
  }
  /* the main numbers first, then the older days and each training. The last numbers stay on this device, so the next time the
     page opens with them at once. A day that is over never changes and is asked for only once. */
  async function loadStats(force) {
    if (numBusy || (!force && numAt && Date.now() - numAt < 60000)) return;
    numBusy = true; numBad = false; showStats();
    try {
      const today = T.day(), days = dayList(), old = store.get(KEPT) || {}, kept = old.days || {}, asked = {};
      const askDay = async (d) => { asked[d] = d < today && kept[d] != null ? kept[d] : await T.read("day." + d); };
      const [total, training, consult, corporate, whatsapp, review] = await Promise.all([...["visit", "ask.training", "ask.consult", "ask.corporate", "whatsapp", "review"].map(T.read), ...days.slice(-7).map(askDay)]);
      const now = { ...kept, ...asked }, gap = days.findLastIndex((d) => now[d] == null);      // draw older days too, if they are known already
      NUM = { days: days.slice(gap + 1).map((d) => [d, now[d]]), total, training, consult, corporate, whatsapp, review, opened: NUM ? NUM.opened : null, part: true }; showStats();
      const [opened] = await Promise.all([Promise.all(S.trainings.filter((t) => !t.hidden).map(async (t) => [t.ar, await T.read("open." + t.id)])), ...days.slice(0, -7).map(askDay)]);
      NUM = { ...NUM, days: days.map((d) => [d, asked[d]]), opened: opened.sort((x, y) => y[1] - x[1]), part: false }; numAt = Date.now();
      store.set(KEPT, { num: NUM, days: Object.fromEntries(days.filter((d) => d < today).map((d) => [d, asked[d]])) });
    } catch { numBad = true; }
    numBusy = false; showStats();
  }
  function dayChart(days) {
    const max = Math.max(...days.map((x) => x[1]), 1), p = 10 ** Math.floor(Math.log10(max / 2 || 1)), half = max <= 2 ? 1 : [1, 2, 5, 10].map((k) => Math.ceil(k * p)).find((k) => k * 2 >= max), top = half * 2;
    return `<div class="chart"><div class="chart__grid" aria-hidden="true">${[top, half, 0].map((n) => `<i><span>${n}</span></i>`).join("")}</div>
      <ul class="chart__bars">${days.map(([d, n], i) => `<li tabindex="0" aria-label="${dayName(d)}: ${visitsTxt(n)}"><b style="height:${(n / top) * 100}%"></b><span class="chart__tip${i < days.length / 3 ? " is-first" : i > (days.length * 2) / 3 ? " is-last" : ""}"><strong>${visitsTxt(n)}</strong>${dayName(d)}</span></li>`).join("")}</ul>
      <div class="chart__x" aria-hidden="true"><span>${dayName(days[0][0])}</span><span>اليوم</span></div></div>`;
  }
  function statsHTML() {
    if (!NUM) return `<section class="panel"><p class="none">${numBad ? "تعذّر تحميل الأرقام. تأكدي من الاتصال ثم اضغطي «تحديث الأرقام»." : "جارٍ تحميل الأرقام…"}</p></section>`;
    const { days, total } = NUM, week = days.slice(-7).reduce((n, x) => n + x[1], 0), opened = NUM.opened || [], seen = opened.filter((x) => x[1]), most = seen.length ? seen[0][1] : 1;
    const line = (l, n) => `<li><span>${l}</span><b>${n}</b></li>`;
    return `${numBad ? `<p class="rev__no" style="margin-bottom:12px">تعذّر تحديث الأرقام الآن. هذه آخر أرقام وصلت.</p>` : ""}
      <div class="facts"><div><b>${days[days.length - 1][1]}</b><span>زيارات اليوم</span></div><div><b>${week}</b><span>آخر 7 أيام</span></div><div><b>${total}</b><span>منذ ${dayName(T.START)}</span></div></div>
      <section class="panel"><h2>الزيارات يومياً</h2>${days.length < 2 ? `<p class="hint">بدأ العد اليوم. يظهر الرسم هنا ابتداءً من الغد.</p>` : `<p class="hint">${NUM.part && days.length === 7 ? "آخر 7 أيام" : days.length < 30 ? "منذ بدء العد" : "آخر 30 يوماً"}. المسي أي عمود لتري رقمه.</p>${dayChart(days)}`}</section>
      <section class="panel"><h2>أكثر التدريبات مشاهدة</h2><p class="hint">عدد من فتحوا «تفاصيل» التدريب.</p>
        ${seen.length ? `<ol class="most">${seen.slice(0, 8).map(([t, n]) => `<li><span>${esc(t)}</span><div><i style="width:${(n / most) * 100}%"></i><b>${n}</b></div></li>`).join("")}</ol>` : `<p class="none">${NUM.opened ? "لم يفتح أحد تفاصيل تدريب بعد." : "جارٍ التحميل…"}</p>`}</section>
      <section class="panel"><h2>ماذا فعل الزوار</h2><p class="hint">نعدّ الطلب عندما يضغط الزائر «إرسال» ويُفتح له واتساب. قد لا يكمل بعضهم الإرسال هناك.</p>
        <ul class="did">${line("طلبات التسجيل في تدريب", NUM.training)}${line("طلبات الاستشارة", NUM.consult)}${line("طلبات المؤسسات", NUM.corporate)}${line("ضغطوا رابط واتساب", NUM.whatsapp)}${line("كتبوا رأياً", NUM.review)}</ul></section>
      ${group("كل الأرقام في جدول", `<div class="nums"><table><thead><tr><th>اليوم</th><th>الزيارات</th></tr></thead><tbody>${[...days].reverse().map(([d, n]) => `<tr><td>${dayName(d)}</td><td>${n}</td></tr>`).join("")}</tbody></table>
        <table><thead><tr><th>التدريب</th><th>المشاهدات</th></tr></thead><tbody>${opened.map(([t, n]) => `<tr><td>${esc(t)}</td><td>${n}</td></tr>`).join("")}</tbody></table></div>`)}`;
  }
  function showStats() {
    const v = $("#stats"); if (!v) return;
    const open = $("details", v); const was = open && open.open;
    v.innerHTML = statsHTML(); v.classList.toggle("is-busy", numBusy && !!NUM); if (was) $("details", v).open = true;
    const b = $("#statsNow"); b.disabled = numBusy; b.textContent = numBusy ? "جارٍ التحديث…" : "تحديث الأرقام";
  }
  V.stats = () => { queueMicrotask(() => { showStats(); loadStats(); }); return head("الإحصائيات", "كم زيارة تصل إلى موقعك، وما الذي يهم الزوار. لا تُحسب زياراتك من هذا الجهاز.", `<button class="btn" type="button" id="statsNow">تحديث الأرقام</button>`) + `<div id="stats" aria-live="polite">${statsHTML()}</div>`; };

  V.contact = () => head("التواصل والطلبات", "أين يجدك الزوار، وأين تصلك طلباتهم.") + `
    <section class="panel"><h2>حساباتك</h2><p class="hint">الحقل الفارغ لا يظهر على الموقع.</p><div class="grid">
      ${field("رقم واتساب", "contact.whatsapp", { type: "null", ltr: true, help: "مع رمز الدولة، مثل 963955976070." })}${field("البريد الإلكتروني", "contact.email", { type: "null", ltr: true })}
      ${field("حساب إنستغرام", "contact.instagram", { type: "null", ltr: true, help: "الاسم فقط بدون @." })}${field("رابط LinkedIn", "contact.linkedin", { type: "null", ltr: true, ph: "https://www.linkedin.com/in/" })}</div></section>
    <section class="panel"><h2>استقبال الطلبات</h2><p class="hint">عندما يملأ الزائر الاستمارة، يُفتح التطبيق الذي تختارينه ومعه نص الطلب، ثم يضغط الزائر «إرسال».</p><div class="grid">
      ${field("تصلني الطلبات عبر", "contact.sendVia", { type: "select", options: [["whatsapp", "واتساب"], ["instagram", "إنستغرام"], ["email", "البريد"]] })}</div></section>
`;

  /* ---------- GitHub connection ---------- */
  let TOKEN = "";                                  // the publishing key, in memory only
  const OLD_REPO = "zeinhjoukhadar.github.io";     // the repository's name before it was corrected
  function cfg() {
    const saved = store.get(CFG) || {}, gh = location.hostname.endsWith(".github.io");
    const repo = saved.repo && saved.repo !== OLD_REPO ? saved.repo : gh ? BASE.split("/")[3] || location.hostname : "zeinjoukhadar.github.io";
    return { owner: saved.owner || (gh ? location.hostname.split(".")[0] : "zeinjoukhadar"), repo, branch: saved.branch || "main", token: TOKEN };
  }

  /* ---------- password ----------
     The site is static, so the password cannot live on a server. The repository holds a salted, slow hash that
     the login screen checks, and the publishing key is stored on this device encrypted with the password. */
  const LOCK_FILE = "assets/js/admin-lock.js", ROUNDS = 600000, MIN = 10;
  const b64 = (u8) => btoa(String.fromCharCode(...u8)), un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
  const session = { get() { try { return sessionStorage.getItem("zjKey"); } catch { return null; } }, set(v) { try { sessionStorage.setItem("zjKey", v); } catch { /* blocked */ } }, del() { try { sessionStorage.removeItem("zjKey"); } catch { /* blocked */ } } };
  let LOCK = [window.ZJ_LOCK, store.get("zjLock")].filter((x) => x && x.hash).sort((x, y) => y.at - x.at)[0] || null;
  let BOX = null;                                  // the encryption key made from the password
  async function derive(pw, lock) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: un64(lock.salt), iterations: lock.n }, k, 512));
    return { hash: b64(bits.slice(0, 32)), raw: bits.slice(32) };
  }
  async function useBox(raw) { BOX = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]); session.set(LOCK.at + ":" + b64(raw)); }
  async function saveToken(t) {
    TOKEN = t;
    const c = store.get(CFG) || {}; delete c.token; delete c.enc;
    if (t && LOCK) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      c.enc = { at: LOCK.at, iv: b64(iv), ct: b64(new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, BOX, new TextEncoder().encode(t)))) };
    } else if (t) c.token = t;
    store.set(CFG, c);
  }
  async function loadToken() {
    const c = store.get(CFG) || {};
    if (!LOCK) { TOKEN = c.token || ""; return; }
    if (c.enc && c.enc.at === LOCK.at) { try { TOKEN = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(c.enc.iv) }, BOX, un64(c.enc.ct))); } catch { TOKEN = ""; } }
    else if (c.token) await saveToken(c.token);
  }
  async function setPassword(pw) {
    const lock = { at: Date.now(), n: ROUNDS, salt: b64(crypto.getRandomValues(new Uint8Array(16))) };
    const d = await derive(pw, lock); lock.hash = d.hash;
    await putFile(LOCK_FILE, `/* Dashboard password check. Written by the dashboard itself; holds no password, only a salted one-way hash. */\nwindow.ZJ_LOCK = ${JSON.stringify(lock)};\n`, "تحديث كلمة سر لوحة التحكم");
    LOCK = lock; store.set("zjLock", lock); await useBox(d.raw); await saveToken(TOKEN);
  }
  const pwProblem = (p1, p2) => (p1.length < MIN ? `اختاري كلمة سر من ${MIN} أحرف على الأقل.` : p1 !== p2 ? "كلمتا السر غير متطابقتين." : "");

  const NEW_KEY = () => `https://github.com/settings/personal-access-tokens/new?name=Zein+dashboard&target_name=${encodeURIComponent(cfg().owner)}&expires_in=365&contents=write`;
  const NEW_CLASSIC = "https://github.com/settings/tokens/new?description=Zein+dashboard&scopes=public_repo";
  V.settings = () => {
    const c = cfg();
    return head("ربط النشر وكلمة السر", "تُضبط مرة واحدة على كل جهاز تستخدمينه.") + `
    <section class="panel"><h2>1. مفتاح النشر</h2><p class="hint">رمز سري من GitHub يسمح لهذه اللوحة بتحديث الموقع. ${TOKEN ? "المفتاح محفوظ على هذا الجهاز." : ""}</p>
      ${TOKEN ? "" : `<ol class="steps"><li>اضغطي «إنشاء المفتاح»، وسجّلي الدخول بحساب <bdi>${esc(c.owner)}</bdi>.</li><li>في <bdi>Repository access</bdi> اختاري <bdi>Only select repositories</bdi>، ثم <bdi>${esc(c.repo)}</bdi>.</li><li>تأكدي أن <bdi>Permissions</bdi> فيها <bdi>Contents: Read and write</bdi>.</li><li>اضغطي <bdi>Generate token</bdi>، وانسخي الرمز، والصقيه هنا.</li></ol>
      <div class="actions" style="margin:14px 0 18px"><a class="btn" href="${esc(NEW_KEY())}" target="_blank" rel="noopener">إنشاء المفتاح</a></div>`}
      <div class="grid"><label class="f f--wide">${TOKEN ? "استبدال المفتاح" : "المفتاح"}<input id="cToken" type="password" dir="ltr" autocomplete="off" placeholder="github_pat_..."><small>لا ترسلي المفتاح لأحد. من يملكه يستطيع تغيير الموقع.</small></label></div>
      <div class="actions"><button class="btn btn--main" type="button" id="saveCfg">حفظ واختبار الربط</button>${TOKEN ? `<button class="btn btn--danger" type="button" id="forget">حذف المفتاح من هذا الجهاز</button>` : ""}</div></section>
    <section class="panel"><h2>2. كلمة سر اللوحة</h2><p class="hint">${LOCK ? "اللوحة محمية بكلمة سر. لتغييرها اكتبي كلمة جديدة." : "بعد تعيينها تظهر شاشة دخول لكل من يفتح رابط اللوحة."}</p>
      ${TOKEN ? `<form id="pwForm"><input type="text" value="zein" autocomplete="username" hidden><div class="grid"><label class="f">كلمة السر الجديدة<input id="p1" type="password" dir="ltr" autocomplete="new-password" required><small>${MIN} أحرف على الأقل، ولا تستخدميها في موقع آخر.</small></label><label class="f">تأكيد كلمة السر<input id="p2" type="password" dir="ltr" autocomplete="new-password" required></label></div>
      <div class="actions"><button class="btn btn--main" type="submit" id="savePw">${LOCK ? "تغيير كلمة السر" : "تعيين كلمة السر"}</button></div></form>` : `<p class="hint">احفظي مفتاح النشر أولاً، ثم تستطيعين تعيين كلمة السر.</p>`}</section>
    ${group("أدير الموقع بحساب متعاون، لا بحساب زين", `<p class="hint">المفتاح السابق يُنشأ من حساب صاحبة الموقع فقط. المتعاون ينشئ مفتاحاً من نوع <bdi>classic</bdi> من حسابه مع صلاحية <bdi>public_repo</bdi>، ثم يلصقه في الخانة نفسها. هذا النوع يصل إلى كل مستودعاتك العامة، فاستخدمه على جهازك الخاص فقط.</p><div class="actions"><a class="btn" href="${esc(NEW_CLASSIC)}" target="_blank" rel="noopener">إنشاء مفتاح متعاون</a></div>`)}
    ${group("إعدادات متقدمة", `<div class="grid grid--3"><label class="f">اسم الحساب<input id="cOwner" dir="ltr" value="${esc(c.owner)}"></label><label class="f">اسم المستودع<input id="cRepo" dir="ltr" value="${esc(c.repo)}"></label><label class="f">الفرع<input id="cBranch" dir="ltr" value="${esc(c.branch)}"></label></div>
      <div class="actions"><button class="btn" type="button" id="download">تنزيل نسخة احتياطية من المحتوى</button></div>`)}`;
  };

  V.guide = () => head("دليل الاستخدام", "كل ما تحتاجينه لإدارة موقعك. القاعدة دائماً: عدّلي، عايني، ثم انشري.", `<button class="btn" type="button" id="printGuide">طباعة الدليل</button>`) + `
    <ol class="guide">
      <li><h2>اربطي اللوحة بحسابك (مرة واحدة)</h2><p>تحتاجين مفتاحاً من GitHub ليعمل زر النشر.</p><ol>
        <li>افتحي صفحة «النشر وكلمة السر» واضغطي «إنشاء المفتاح»، ثم سجّلي الدخول بحسابك.</li>
        <li>في <bdi>Repository access</bdi> اختاري <bdi>Only select repositories</bdi>، ثم مستودع الموقع.</li>
        <li>تأكدي أن <bdi>Permissions</bdi> فيها <bdi>Contents: Read and write</bdi>.</li>
        <li>اضغطي <bdi>Generate token</bdi>، وانسخي المفتاح، والصقيه في اللوحة، ثم اضغطي «حفظ واختبار الربط».</li></ol><button class="btn" type="button" data-go="settings">فتح النشر وكلمة السر</button></li>
      <li><h2>ضعي كلمة سر للوحة</h2><p>من الصفحة نفسها اكتبي كلمة سر من 10 أحرف على الأقل. بعدها تظهر شاشة دخول لكل من يفتح رابط اللوحة. عند الانتهاء اضغطي «خروج»، وتُقفل اللوحة وحدها بعد نصف ساعة بلا استخدام.</p><p style="margin-top:8px">على جهاز جديد: ادخلي بكلمة السر، ثم الصقي مفتاح النشر مرة واحدة.</p></li>
      <li><h2>غيّري سعر تدريب أو موعده</h2><ol><li>من «التدريبات» اضغطي «تعديل» بجانب التدريب.</li><li>غيّري السعر أو التاريخ، ثم اضغطي «تم».</li></ol><button class="btn" type="button" data-go="trainings">فتح التدريبات</button></li>
      <li><h2>افتحي التسجيل أو اقفليه</h2><p>من قائمة «حالة التسجيل» بجانب كل تدريب:</p><ul>
        <li><b>التسجيل مفتوح:</b> أضيفي تاريخ البداية وعدد المقاعد المتبقية، فيظهر في «التدريبات القادمة».</li>
        <li><b>التسجيل مقفل:</b> يبقى التدريب ظاهراً ولا يستقبل طلبات.</li><li><b>قريباً:</b> يستطيع الزائر تسجيل اهتمامه فقط.</li></ul>
        <p style="margin-top:8px">كلما حُجز مقعد، حدّثي «المقاعد المتبقية» بنفسك ثم انشري.</p></li>
      <li><h2>أضيفي تدريباً جديداً</h2><ol><li>من «التدريبات» اضغطي «إضافة تدريب» واملئي الاسم والسعر والنصوص.</li><li>يكون التدريب مخفياً في البداية. عندما يجهز، أزيلي علامة «إخفاء التدريب من الموقع» من «خيارات».</li></ol></li>
      <li><h2>اطلبي تقييماً من المتدربين</h2><p>بعد كل تدريب أرسلي هذا الرابط للمتدربين:</p>${reviewLink()}<ol style="margin-top:14px"><li>يكتب المتدرب رأيه ويختار النجوم، فيصلك على واتساب.</li><li>انسخي الرسالة كاملة: اضغطي عليها مطولاً، ثم «نسخ».</li><li>افتحي «الآراء والأرقام والصور» والصقيها في «رأي جديد من واتساب».</li><li>اضغطي «إضافة إلى الموقع» إذا أردتِ نشره، أو «رفض» إذا لم تريديه.</li></ol><p style="margin-top:8px">صفحة التقييم لا تقبل الأحرف المكررة أو الأرقام أو الكلام غير المفهوم. وإن وصلك رأي كهذا، يظهر فوقه تنبيه أحمر.</p><p style="margin-top:8px">إذا كانت لديكِ تعديلات أخرى غير منشورة، يبقى الرأي معها حتى تضغطي «نشر التعديلات». لحذف رأي منشور اضغطي «حذف الرأي» ثم انشري.</p><button class="btn" type="button" data-go="proof">فتح الآراء</button></li>
      <li><h2>تابعي زوار موقعك</h2><p>من «الإحصائيات» ترين عدد الزيارات كل يوم، وأكثر التدريبات مشاهدة، وعدد الطلبات. الأرقام تقريبية، وتتحدث كلما فتحتِ الصفحة.</p><button class="btn" type="button" data-go="stats">فتح الإحصائيات</button></li>
      <li><h2>أضيفي صوراً أو استبدليها</h2><ol><li><b>صور المعرض:</b> من «الآراء والأرقام والصور» اضغطي «إضافة صور»، واختاري صورة أو أكثر من جوالك أو جهازك، ثم اكتبي وصفاً لكل صورة.</li><li><b>للتغيير:</b> اضغطي «استبدال» بجانب الصورة، أو «تقديم» لتغيير ترتيبها، أو «إزالة».</li><li><b>صورة لتدريب محدد:</b> من «التدريبات» اضغطي «تعديل» ثم «إضافة صورة». تظهر داخل تفاصيل التدريب.</li><li>عايني ثم انشري. تُرفع الصور عند النشر فقط.</li></ol><p style="margin-top:8px">خذي موافقة الأشخاص الظاهرين قبل النشر. إزالة الصورة تخفيها عن الموقع، لكن نسخة منها تبقى في سجل GitHub العام.</p><button class="btn" type="button" data-go="proof">فتح الصور</button></li>
      <li><h2>عايني ثم انشري</h2><ol><li>اضغطي «معاينة» في الأعلى لتري الموقع بتعديلاتك على الجوال والكمبيوتر.</li><li>اضغطي «نشر التعديلات». ترينه على جهازك فوراً، ويصل إلى باقي الزوار خلال أقل من دقيقة عادةً.</li></ol><p style="margin-top:8px">تعديلاتك محفوظة على جهازك حتى لو أغلقتِ الصفحة، لكنها لا تظهر للزوار قبل النشر.</p></li>
    </ol>
    <div style="height:16px"></div>
    <section class="panel"><h2 style="margin-bottom:14px">أسئلة سريعة</h2><dl class="qa">
      <dt>نشرت ولم يتغير الموقع؟</dt><dd>على جهازك يظهر التعديل فوراً. على الأجهزة الأخرى انتظري دقيقة ثم حدّثي الصفحة.</dd>
      <dt>ظهرت رسالة أن المفتاح غير صالح؟</dt><dd>انتهت مدته. أنشئي مفتاحاً جديداً كما في الخطوة الأولى.</dd>
      <dt>نسيت كلمة السر؟</dt><dd>من شاشة الدخول اضغطي «نسيت كلمة السر»، والصقي مفتاح النشر، ثم اختاري كلمة جديدة. إذا ضاع المفتاح أيضاً، أنشئي مفتاحاً جديداً من حسابك على GitHub.</dd>
      <dt>أخطأت في تعديل؟</dt><dd>قبل النشر اضغطي «تجاهل التعديلات» لتعودي إلى آخر نسخة منشورة.</dd>
      <dt>كيف أغيّر النصوص الإنجليزية؟</dt><dd>هذه اللوحة تعدّل العربية فقط. النصوص الإنجليزية في ملف data-en.js ويعدّلها من يدير الموقع تقنياً. الأسعار والمواعيد والحالات مشتركة بين اللغتين.</dd></dl></section>`;

  /* ---------- navigation ---------- */
  const I = { stats: '<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', trainings: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M9 10v9"/>', consulting: '<path d="M4 5h16v11H11l-4 4v-4H4z"/>', texts: '<path d="M5 6h14M5 11h14M5 16h8"/>', proof: '<path d="M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.600 9z"/>', contact: '<rect x="4" y="6" width="16" height="12" rx="2"/><path d="M4 8l8 5 8-5"/>', guide: '<path d="M12 6c-2-1.500-5-1.500-8-1v13c3-.5 6-.5 8 1 2-1.500 5-1.500 8-1V5c-3-.5-6-.5-8 1zM12 6v13"/>', settings: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>' };
  const TABS = [["home", "الرئيسية"], ["stats", "الإحصائيات"], ["trainings", "التدريبات"], ["consulting", "الاستشارات والمؤسسات"], ["texts", "نصوص الموقع"], ["proof", "الآراء والأرقام والصور"], ["contact", "التواصل والطلبات"], null, ["guide", "دليل الاستخدام"], ["settings", "النشر وكلمة السر"]];
  let tab = V[location.hash.slice(1)] ? location.hash.slice(1) : "home";
  function sideMenu() {
    const n = waiting().length;
    $("#side").innerHTML = TABS.map((t) => (t ? `<button type="button" data-go="${t[0]}" ${t[0] === tab ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${I[t[0]]}</svg>${t[1]}${t[0] === "proof" && n ? `<span class="badge" aria-label="${count(n)} قرارك">${n}</span>` : ""}</button>` : "<hr>")).join("");
    const side = $("#side"), on = $("[aria-current]", side);
    if (on && side.scrollWidth > side.clientWidth) side.scrollLeft += on.getBoundingClientRect().left + on.offsetWidth / 2 - innerWidth / 2;
  }
  function render(keep) {
    const y = scrollY, opened = keep ? $$("#view details").map((d) => d.open) : null;
    sideMenu();
    $("#view").innerHTML = V[tab]();
    if (opened) $$("#view details").forEach((d, i) => { if (opened[i] != null) d.open = opened[i]; });
    refreshState();
    scrollTo(0, keep ? y : 0);
  }
  function go(t) { tab = t; history.replaceState(null, "", "#" + t); say(""); render(); }

  /* ---------- actions ---------- */
  document.addEventListener("input", (e) => {
    if (e.target.id === "q") { filter.q = e.target.value.trim().toLowerCase(); $("#rows").innerHTML = rows(); }
    if (e.target.id === "ft") { filter.track = e.target.value; $("#rows").innerHTML = rows(); }
  });
  document.addEventListener("click", (e) => {
    const hit = (s) => e.target.closest(s); let b;
    if ((b = hit("[data-go]"))) { e.preventDefault(); go(b.dataset.go); }
    else if ((b = hit("[data-copy]"))) copy(b.dataset.copy);
    else if ((b = hit("[data-edit]"))) openDrawer(+b.dataset.edit);
    else if (hit("[data-close-drawer]")) $("#drawer").close();
    else if ((b = hit("[data-lockall]"))) { const v = b.dataset.lockall === "1"; S.trainings.forEach((t) => { t.locked = v; }); touched(); render(true); toast(v ? "قُفل التسجيل في كل التدريبات" : "أُلغي القفل عن كل التدريبات"); }
    else if ((b = hit("[data-move]"))) { const j = cur + +b.dataset.move; [S.trainings[cur], S.trainings[j]] = [S.trainings[j], S.trainings[cur]]; touched(); cur = j; $("#drawerBody").innerHTML = drawerHTML(j); toast("تغيّر الترتيب"); }
    else if ((b = hit("[data-photo]"))) photoAction(b);
    else if ((b = hit("[data-shot]"))) { const i = +b.dataset.shot; [S.gallery[i - 1], S.gallery[i]] = [S.gallery[i], S.gallery[i - 1]]; touched(); render(true); }
    else if (hit("[data-dup]")) { const c = clone(S.trainings[cur]); c.id = "training-" + Date.now().toString(36); c.ar += " (نسخة)"; c.hidden = true; S.trainings.splice(cur + 1, 0, c); touched(); openDrawer(cur + 1); toast("هذه نسخة مخفية من التدريب"); }
    else if ((b = hit("[data-add]"))) {
      if (b.dataset.add === "training") { filter.q = filter.track = ""; S.trainings.push({ id: "training-" + Date.now().toString(36), track: S.tracks[0].id, ar: "تدريب جديد", en: "New training", about: "", audience: "", topics: [], outcomes: [], req: "", hours: 3, sessions: 1, group: 0, private: 0, status: "soon", date: null, hidden: true }); touched(); openDrawer(S.trainings.length - 1); return; }
      if (b.dataset.add === "faq") S.faq.push(["", ""]);
      if (b.dataset.add === "tst") S.testimonials.push({ name: "", training: "", text: "", rating: null });
      touched(); render(true);
    } else if ((b = hit("[data-del]"))) {
      const k = b.dataset.del, i = +b.dataset.i;
      if (k === "training") { if (confirm(`حذف «${S.trainings[cur].ar}»؟ يمكنك إخفاؤه بدلاً من حذفه.`)) { S.trainings.splice(cur, 1); touched(); $("#drawer").close(); toast("حُذف التدريب"); } return; }
      if (!confirm({ faq: "حذف هذا السؤال؟", tst: "حذف هذا الرأي؟", shot: "إزالة هذه الصورة من الموقع؟" }[k])) return;
      ({ faq: S.faq, tst: S.testimonials, shot: S.gallery })[k].splice(i, 1); touched(); render(true);
    } else if ((b = hit("[data-accept]"))) decide(b.dataset.accept, true);
    else if ((b = hit("[data-refuse]"))) decide(b.dataset.refuse, false);
    else if (hit("#pasteReview")) { const g = receive($("#pasteBox").value); if (g) render(true); tellReceived(g); }
    else if (hit("#restoreOld")) { S = normalize(pendingDraft); say(""); touched(); render(); toast("استرجعتِ تعديلاتك"); }
    else if (hit("#dropOld")) { store.del(DRAFT); store.del("zjAdminDraft"); say(""); }
    else if (hit("#statsNow")) loadStats(true);
    else if (hit("#printGuide")) print();
    else if (hit("#saveCfg")) saveAndTest();
    else if (hit("#forget")) { saveToken("").then(() => { render(); toast("حُذف المفتاح من هذا الجهاز"); }); }
    else if (hit("#download")) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([fileText()], { type: "text/javascript" })); a.download = "data.js"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  });
  $("#discardBtn").addEventListener("click", () => { if (!confirm("تجاهل كل التعديلات غير المنشورة؟")) return; S = JSON.parse(base); store.del(DRAFT); render(); toast("عدتِ إلى آخر نسخة منشورة"); });

  /* ---------- preview ---------- */
  const pv = $("#pv"); let mode = "phone";
  function fitPreview() {
    const [w, h] = mode === "phone" ? [390, 844] : [1440, 900], st = $(".pv__stage"), f = $("#pvFrame");
    const k = Math.min(1, (st.clientHeight - 24) / h, (st.clientWidth - 24) / w);
    f.style.cssText = `width:${w}px;height:${h}px;transform:scale(${k})`;
    $(".pv__shell").style.cssText = `width:${w * k}px;height:${h * k}px`;
    $$("[data-pv]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pv === mode)));
  }
  $("#previewBtn").addEventListener("click", () => { store.set("zjDraft", cleaned()); pv.showModal(); fitPreview(); $("#pvFrame").src = "index.html?preview=1&embed=1&lang=ar"; });
  $$("[data-pv]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.pv; fitPreview(); }));
  $("[data-close-pv]").addEventListener("click", () => pv.close());
  pv.addEventListener("close", () => { $("#pvFrame").src = "about:blank"; });
  addEventListener("resize", () => { if (pv.open) fitPreview(); });

  /* ---------- checks before publishing ---------- */
  function cleaned() {
    const s = clone(S), c = s.contact;
    if (c.whatsapp) { let n = String(c.whatsapp).replace(/\D/g, "").replace(/^00/, ""); if (/^09\d{8}$/.test(n)) n = "963" + n.slice(1); c.whatsapp = n || null; }
    if (c.instagram) c.instagram = String(c.instagram).replace(/^.*instagram\.com\//, "").replace(/[@/\s]/g, "") || null;
    if (c.linkedin && !/^https?:\/\//.test(c.linkedin)) c.linkedin = "https://" + c.linkedin;
    delete c.reviewsUrl;
    s.testimonials = s.testimonials.filter((t) => t.name || t.text);
    s.faq = s.faq.filter((q) => q[0] || q[1]);
    return s;
  }
  function problems(s) {
    const out = [];
    s.trainings.filter((t) => !t.hidden).forEach((t) => {
      const n = t.ar && t.ar.trim();
      if (!n) { out.push("يوجد تدريب بدون اسم."); return; }
      if (!t.hours || !t.sessions) out.push(`«${n}»: اكتبي عدد الساعات والجلسات.`);
      if (!Z.value(t, "group", s).n || !Z.value(t, "private", s).n) out.push(`«${n}»: اكتبي سعر المقعد وسعر التدريب الخاص.`);
      if (stateOf(t) === "open" && !t.date) out.push(`«${n}»: التسجيل مفتوح، فاختاري تاريخ البداية.`);
      if (t.seatsLeft != null && t.seatsLeft > (t.seatsTotal || 20)) out.push(`«${n}»: المقاعد المتبقية أكثر من المقاعد كلها.`);
    });
    s.testimonials.forEach((t) => { if (!t.name || !t.text) out.push("يوجد رأي ينقصه الاسم أو النص."); });
    return [...new Set(out)].map(esc);
  }

  /* ---------- publishing ---------- */
  const fileText = (site = cleaned()) => `/* محتوى الموقع. يُعدَّل من لوحة التحكم admin.html */\nwindow.SITE = ${JSON.stringify(site, null, 2)};\n`;
  const toB64 = (str) => { let bin = ""; new TextEncoder().encode(str).forEach((b) => { bin += String.fromCharCode(b); }); return btoa(bin); };
  const fromB64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, "")), (c) => c.charCodeAt(0)));
  const api = () => {
    const c = cfg();
    return { branch: c.branch, repo: `https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`, headers: { Authorization: `Bearer ${c.token}`, Accept: "application/vnd.github+json" } };
  };
  const why = (s) => ({ 401: "المفتاح غير صالح أو انتهت مدته. أنشئي مفتاحاً جديداً من الخطوة الأولى في الدليل.", 403: "المفتاح لا يملك صلاحية الكتابة. اجعلي Contents على Read and write.", 404: "لم نجد مستودع الموقع. تأكدي أن المفتاح يشمل هذا المستودع، ومن اسم الحساب والمستودع في «إعدادات متقدمة».", 409: "تغيّر الموقع أثناء النشر. اضغطي «نشر التعديلات» مرة أخرى." }[s] || (typeof s === "number" ? `لم يقبل GitHub الطلب (رمز ${s}). حاولي بعد قليل.` : "لا يوجد اتصال بـ GitHub. تأكدي من الإنترنت وحاولي مرة أخرى."));
  const readLive = async (g) => {
    const r = await fetch(`${g.repo}/contents/assets/js/data.js?ref=${encodeURIComponent(g.branch)}`, { headers: g.headers, cache: "no-store" });
    if (!r.ok) throw r.status;
    return r.json();
  };

  /* a real test of write access: an unattached blob changes nothing on the site */
  async function canWrite(token) {
    const g = api(); g.headers.Authorization = `Bearer ${token}`;
    const r = await fetch(`${g.repo}/git/blobs`, { method: "POST", headers: { ...g.headers, "Content-Type": "application/json" }, body: JSON.stringify({ content: "dashboard connection test", encoding: "utf-8" }) });
    if (!r.ok) throw r.status;
  }
  async function putFile(path, text, message) {
    const g = api(), url = `${g.repo}/contents/${path}`;
    const old = await fetch(`${url}?ref=${encodeURIComponent(g.branch)}`, { headers: g.headers, cache: "no-store" });
    if (!old.ok && old.status !== 404) throw old.status;
    const sha = old.ok ? (await old.json()).sha : undefined;
    const r = await fetch(url, { method: "PUT", headers: { ...g.headers, "Content-Type": "application/json" }, body: JSON.stringify({ message, content: toB64(text), branch: g.branch, sha }) });
    if (!r.ok) throw r.status;
  }
  async function saveAndTest() {
    const v = (id) => $(id).value.trim(), t = v("#cToken") || TOKEN;
    if (!t) return say("الصقي المفتاح أولاً.", "bad");
    store.set(CFG, { ...(store.get(CFG) || {}), owner: v("#cOwner"), repo: v("#cRepo"), branch: v("#cBranch") || "main" });
    const b = $("#saveCfg"); b.disabled = true; b.textContent = "جارٍ الاختبار…";
    try { await canWrite(t); await saveToken(t); render(); say(LOCK ? "تم الربط. يمكنك النشر من هذا الجهاز الآن." : "تم الربط. يمكنك النشر الآن. بقي أن تعيّني كلمة سر للوحة في الأسفل.", "ok"); }
    catch (s) { b.disabled = false; b.textContent = "حفظ واختبار الربط"; say(why(s), "bad"); }
  }
  document.addEventListener("submit", async (e) => {
    if (e.target.id !== "pwForm") return;
    e.preventDefault();
    const bad = pwProblem($("#p1").value, $("#p2").value); if (bad) return say(bad, "bad");
    const b = $("#savePw"), had = !!LOCK; b.disabled = true; b.textContent = "جارٍ الحفظ…";
    try { await setPassword($("#p1").value); render(); $("#logoutBtn").hidden = false; say(`${had ? "تغيّرت" : "عُيّنت"} كلمة السر. تعمل على هذا الجهاز الآن، وعلى باقي الأجهزة خلال أقل من دقيقة عادةً.`, "ok"); }
    catch (s) { render(); say(why(s), "bad"); }
  });

  const blob64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
  /* photos and texts go up together in one commit, so the site never shows a text whose photo is missing */
  async function commitAll(g, head, add, gone, text, step) {
    const call = async (path, body, method = "POST") => {
      const r = await fetch(`${g.repo}/git/${path}`, { method: body ? method : "GET", headers: { ...g.headers, ...(body ? { "Content-Type": "application/json" } : {}) }, cache: "no-store", body: body && JSON.stringify(body) });
      if (!r.ok) throw r.status; return r.json();
    };
    const file = (path, sha) => ({ path, mode: "100644", type: "blob", sha }), tree = [];
    for (const [i, [path, blob]] of add.entries()) { step(`رفع الصور ${i + 1} من ${add.length}…`); tree.push(file(path, (await call("blobs", { content: await blob64(blob), encoding: "base64" })).sha)); }
    step("جارٍ النشر…");
    if (gone.length) {
      const r = await fetch(`${g.repo}/contents/${DIR.slice(0, -1)}?ref=${head}`, { headers: g.headers, cache: "no-store" });
      if (!r.ok && r.status !== 404) throw r.status;
      const have = r.ok ? (await r.json()).map((f) => f.path) : [];
      gone.filter((p) => have.includes(p)).forEach((p) => tree.push(file(p, null)));
    }
    tree.push({ path: "assets/js/data.js", mode: "100644", type: "blob", content: text });
    const old = await call(`commits/${head}`), made = await call("trees", { base_tree: old.tree.sha, tree });
    const c = await call("commits", { message: "تحديث المحتوى والصور من لوحة التحكم", tree: made.sha, parents: [head] });
    try { await call(`refs/heads/${g.branch}`, { sha: c.sha, force: false }, "PATCH"); } catch (s) { throw s === 422 ? 409 : s; }
  }

  /* tells her the moment the edits have reached everyone */
  async function watchLive(sent) {
    const t0 = Date.now(), tell = (t) => { const n = $("#liveNote"); if (n) n.textContent = t; };
    while (liveRaw === sent || Date.now() - t0 < 1000) {
      await new Promise((r) => setTimeout(r, 4000));
      if (liveRaw !== sent) return;
      try { if ((await ZJ_LIVE.published()) === sent) { tell("وصلت إلى كل الزوار."); toast("وصلت التعديلات إلى كل الزوار"); return; } } catch { /* try again */ }
      if (Date.now() - t0 > 180000) { tell("تأخر وصولها إلى باقي الزوار أكثر من المعتاد. إذا لم تظهر بعد عشر دقائق، انشري مرة أخرى."); return; }
    }
  }

  async function publish() {
    const next = cleaned(), bad = problems(next), before = JSON.stringify(S);
    if (bad.length) return say(`أكملي ما يلي ثم انشري:<ul>${bad.map((x) => `<li>${x}</li>`).join("")}</ul>`, "bad");
    if (!cfg().token) { go("settings"); return say("اربطي اللوحة أولاً، ثم اضغطي «نشر التعديلات». تعديلاتك محفوظة."); }
    const btn = $("#publishBtn"); btn.disabled = true; btn.textContent = "جارٍ النشر…";
    try {
      const g = api(), box = {};
      const ref = await fetch(`${g.repo}/git/ref/heads/${encodeURIComponent(g.branch)}`, { headers: g.headers, cache: "no-store" });
      if (!ref.ok) throw ref.status;
      const headSha = (await ref.json()).object.sha, live = await readLive({ ...g, branch: headSha });
      try { new Function("window", fromB64(live.content))(box); } catch { /* unreadable file: publishing repairs it */ }
      if (box.SITE && JSON.stringify(box.SITE) !== liveRaw && !confirm("نُشرت نسخة أحدث من الموقع من جهاز آخر أو قبل قليل. إذا تابعتِ ستحلّ نسختك مكانها. متابعة النشر؟")) return;
      const was = refs(box.SITE), now = refs(next), add = [];
      for (const p of now.filter((x) => !was.includes(x))) {
        const blob = await P.get(p);
        if (!blob) { const i = next.gallery.findIndex((x) => x.src === p), t = next.trainings.find((x) => x.photo === p); say(`لم تعد ${i >= 0 ? `الصورة رقم ${i + 1} في المعرض` : `صورة «${esc(t ? t.ar : "")}»`} محفوظة على هذا الجهاز. استبدليها أو أزيليها، ثم انشري.`, "bad"); return; }
        add.push([p, blob]);
      }
      const gone = was.filter((p) => !now.includes(p));
      if (add.length || gone.length) await commitAll(g, headSha, add, gone, fileText(next), (t) => { btn.textContent = t; });
      else {
        const r = await fetch(`${g.repo}/contents/assets/js/data.js`, { method: "PUT", headers: { ...g.headers, "Content-Type": "application/json" }, body: JSON.stringify({ message: "تحديث المحتوى من لوحة التحكم", content: toB64(fileText(next)), branch: g.branch, sha: live.sha }) });
        if (!r.ok) throw r.status;
      }
      const sent = JSON.stringify(next);
      ZJ_LIVE.save(box.SITE ? JSON.stringify(box.SITE) : liveRaw, sent); watchLive(sent);
      liveRaw = sent; base = JSON.stringify(normalize(next)); settleInbox(next);
      if (JSON.stringify(S) !== before) { touched(); say("نُشرت التعديلات. ما غيّرتِه أثناء النشر لم يُنشر بعد، فاضغطي «نشر التعديلات» مرة أخرى.", "ok"); return; }
      S = normalize(next);
      clearTimeout(saveT); store.del(DRAFT); store.del("zjAdminDraft"); render(true);
      say(`نُشرت التعديلات، وترينها على هذا الجهاز الآن. <span id="liveNote">نرسلها إلى باقي الزوار…</span> <a href="${esc(BASE)}" target="_blank" rel="noopener">فتح الموقع</a>`, "ok");
    } catch (s) { say(why(s), "bad"); }
    finally { btn.textContent = "نشر التعديلات"; refreshState(); }
  }
  $("#publishBtn").addEventListener("click", publish);

  /* ---------- start: bring back unpublished edits ---------- */
  let pendingDraft = null;
  function boot() {
    document.body.classList.remove("is-locked"); $("#logoutBtn").hidden = !LOCK;
    store.set("zjMine", 1);      // this device belongs to Zein: her visits are not counted (counts.js)
    const d = store.get(DRAFT), old = store.get("zjAdminDraft");
    if (d && d.data && d.base === liveRaw) S = normalize(d.data);
    else if ((d && d.data) || (old && old.trainings)) pendingDraft = (d && d.data) || old;
    settleInbox(window.SITE); P.heal(); render(); tidyPhotos(); backToPlace();
    if (pendingDraft && JSON.stringify(normalize(pendingDraft)) !== base) say(`لديكِ تعديلات قديمة لم تُنشر، وقد تغيّر الموقع بعدها.<br><button class="btn" type="button" id="restoreOld">استرجاعها</button> <button class="btn" type="button" id="dropOld">حذفها</button>`);
  }

  /* a refresh keeps the same page, the same height and the open training */
  function backToPlace() {
    let p = null; try { p = JSON.parse(sessionStorage.getItem("zjAdmPlace")); } catch { /* storage blocked */ }
    const nav = performance.getEntriesByType("navigation")[0];
    if (p && nav && nav.type === "reload" && p.tab === tab) {
      if (tab === "trainings" && p.filter) { Object.assign(filter, p.filter); render(); }
      $$("#view details").forEach((d, i) => { if (p.open[i] != null) d.open = !!p.open[i]; });
      const go = () => scrollTo({ top: p.y, behavior: "instant" }); go(); if (document.fonts) document.fonts.ready.then(go);
      const i = p.training ? S.trainings.findIndex((t) => t.id === p.training) : -1; if (i >= 0) { openDrawer(i); $("#drawer").scrollTop = p.dy; }
    }
    addEventListener("pagehide", () => { try { sessionStorage.setItem("zjAdmPlace", JSON.stringify({ tab, y: scrollY, filter, open: $$("#view details").map((d) => +d.open), training: cur >= 0 ? S.trainings[cur].id : null, dy: $("#drawer").scrollTop })); } catch { /* storage blocked */ } });
  }

  /* forget waiting photos that are on the site already, or that nothing uses any more */
  async function tidyPhotos() {
    const live = refs(window.SITE), used = [...refs(S), ...refs(pendingDraft)];
    for (const k of await P.keys()) {
      const age = Date.now() - parseInt((k.match(/u-([a-z0-9]+)-/) || [])[1], 36);
      if ((live.includes(k) && age > 864e5) || (!used.includes(k) && age > 7 * 864e5)) await P.del(k);
    }
  }

  /* ---------- login screen ---------- */
  const gateSay = (t, bad) => { const m = $("#gateMsg"); m.textContent = t; m.classList.toggle("bad", !!bad); };
  function gateShow(reset) { $("#loginForm").hidden = reset; $("#resetForm").hidden = !reset; gateSay(""); $(reset ? "#rKey" : "#pw").focus(); }
  $("#showReset").addEventListener("click", () => gateShow(true));
  $("#showLogin").addEventListener("click", () => gateShow(false));
  const busy = async (form, fn) => { const b = $("[type=submit]", form); b.disabled = true; gateSay("جارٍ التحقق…"); try { await fn(); } finally { b.disabled = false; } };
  $("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    busy(e.target, async () => {
      const d = await derive($("#pw").value, LOCK);
      if (d.hash !== LOCK.hash) { gateSay("كلمة السر غير صحيحة.", true); $("#pw").select(); return; }
      $("#pw").value = ""; await useBox(d.raw); await loadToken(); boot();
    });
  });
  $("#resetForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const bad = pwProblem($("#r1").value, $("#r2").value); if (bad) return gateSay(bad, true);
    busy(e.target, async () => {
      const t = $("#rKey").value.trim();
      try { await canWrite(t); TOKEN = t; await setPassword($("#r1").value); e.target.reset(); boot(); } catch (s) { TOKEN = ""; gateSay(why(s), true); }
    });
  });
  function lockNow() { if (isDirty()) store.set(DRAFT, { base: liveRaw, data: S }); session.del(); leaving = true; location.reload(); }
  $("#logoutBtn").addEventListener("click", lockNow);
  let idle = Date.now();
  ["pointerdown", "keydown"].forEach((n) => addEventListener(n, () => { idle = Date.now(); }, { passive: true }));
  setInterval(() => { if (LOCK && !document.body.classList.contains("is-locked") && Date.now() - idle > 30 * 60000) lockNow(); }, 30000);

  (async () => {
    if (window.ZJ_LOCK === undefined) return gateSay("لم تُحمَّل اللوحة كاملة. حدّثي الصفحة.", true);
    if (!LOCK) { await loadToken(); return boot(); }
    if (!window.crypto || !crypto.subtle) return gateSay("افتحي اللوحة من رابط الموقع الذي يبدأ بـ https.", true);
    const [at, raw] = (session.get() || "").split(":");
    if (raw && +at === LOCK.at) { try { await useBox(un64(raw)); await loadToken(); return boot(); } catch { session.del(); } }
    gateShow(false);
  })();
})();
