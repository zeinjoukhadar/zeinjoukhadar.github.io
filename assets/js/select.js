/* Drop-down lists in the site's own look. The real <select> stays in the page, so forms, labels,
   translation and checks work as before; only the list that opens is ours. */
(() => {
  "use strict";
  if (!("popover" in HTMLElement.prototype)) return;      // older browsers keep their own list
  const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  let list = null, sel = null, at = -1, items = [], byTouch = false, typed = "", typedT = 0;
  const usable = (s) => s && !s.disabled && !s.multiple && s.size < 2;
  const labelOf = (s) => s.getAttribute("aria-label") || ((s.labels && s.labels[0]) ? [...s.labels[0].childNodes].filter((n) => n !== s && n.nodeName !== "SMALL").map((n) => n.textContent).join(" ").trim() : "");

  function build() {
    list = document.createElement("div");
    list.className = "zlist" + (sel.classList.contains("st") ? " zlist--st" : ""); list.popover = "manual"; list.tabIndex = -1; list.id = "zlist";
    list.setAttribute("role", "listbox"); list.setAttribute("aria-label", labelOf(sel)); items = [];
    const add = (o, to) => {
      const d = document.createElement("div"), i = items.length;
      d.className = "zlist__o"; d.id = "zo" + i; d.dataset.v = o.value; d.setAttribute("role", "option"); d.setAttribute("aria-selected", String(o.selected));
      const off = o.disabled || (o.parentNode.nodeName === "OPTGROUP" && o.parentNode.disabled); if (off) d.setAttribute("aria-disabled", "true");
      const t = document.createElement("span"); t.textContent = o.textContent.trim(); d.append(t); d.insertAdjacentHTML("beforeend", TICK);
      items.push({ d, o, off, text: t.textContent.toLowerCase() }); to.append(d);
    };
    [...sel.children].forEach((c, n) => {
      if (c.nodeName === "OPTION") return add(c, list);
      const g = document.createElement("div"), h = document.createElement("div");
      g.setAttribute("role", "group"); h.className = "zlist__g"; h.id = "zg" + n; h.textContent = c.label; g.setAttribute("aria-labelledby", h.id);
      g.append(h); [...c.children].forEach((o) => add(o, g)); list.append(g);
    });
    (sel.closest("dialog") || document.body).append(list);
  }
  function place() {
    const r = sel.getBoundingClientRect(), W = document.documentElement.clientWidth, H = innerHeight, gap = 6, edge = 10;
    if (r.bottom < 0 || r.top > H) return close();
    const w = Math.min(Math.max(r.width, 230), W - edge * 2), rtl = getComputedStyle(sel).direction === "rtl";
    list.style.width = w + "px"; list.style.maxHeight = "none";
    const need = list.scrollHeight + 2, below = H - r.bottom - gap - edge, above = r.top - gap - edge, up = below < Math.min(need, 240) && above > below;
    const h = Math.min(need, 380, up ? above : below);
    list.style.maxHeight = h + "px"; list.classList.toggle("is-up", up);
    list.style.left = Math.min(Math.max(edge, rtl ? r.right - w : r.left), W - w - edge) + "px";
    list.style.top = (up ? r.top - gap - h : r.bottom + gap) + "px";
  }
  function move(i, scroll = true) {
    if (at >= 0) items[at].d.classList.remove("is-at");
    at = i; if (i < 0) return;
    items[i].d.classList.add("is-at"); list.setAttribute("aria-activedescendant", items[i].d.id);
    if (scroll) items[i].d.scrollIntoView({ block: "nearest", behavior: "instant" });
  }
  function step(from, dir) { for (let i = from + dir; i >= 0 && i < items.length; i += dir) if (!items[i].off) return i; return at; }
  function open(s, touch) {
    if (sel === s) return close(true); close();
    sel = s; byTouch = touch; build(); if (!items.length) return close();
    list.showPopover(); place(); if (!list) return; sel.classList.add("is-open");
    list.focus({ preventScroll: true });
    const cur = items.findIndex((x) => x.o.selected && !x.off); move(cur >= 0 ? cur : step(-1, 1));
  }
  function close(back) {
    if (!sel) return; const s = sel, l = list; sel = list = null; at = -1; items = []; typed = "";
    s.classList.remove("is-open"); if (l) l.remove();
    if (back && !byTouch && s.isConnected) s.focus({ preventScroll: true });
  }
  function pick(i) {
    const x = items[i]; if (!x || x.off) return; const s = sel, changed = !x.o.selected;
    x.o.selected = true; close(true);
    if (changed) ["input", "change"].forEach((n) => s.dispatchEvent(new Event(n, { bubbles: true })));
  }

  /* opening: mouse, touch, label, keyboard */
  document.addEventListener("mousedown", (e) => { const s = e.target.closest && e.target.closest("select"); if (!usable(s) || e.button) return; e.preventDefault(); open(s, false); });
  let tap = null;
  document.addEventListener("touchstart", (e) => { const s = e.target.closest("select"); tap = usable(s) && e.touches.length === 1 ? { s, x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (tap && Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap = null; }, { passive: true });
  document.addEventListener("touchend", (e) => { if (!tap || !e.cancelable) return; const s = tap.s; tap = null; e.preventDefault(); open(s, true); }, { passive: false });
  document.addEventListener("click", (e) => { const l = e.target.closest("label"), s = l && l.control; if (s && s.nodeName === "SELECT" && e.target !== s && usable(s)) { e.preventDefault(); open(s, e.pointerType === "touch"); } });
  document.addEventListener("keydown", (e) => {
    if (!sel) { const s = e.target; if (s.nodeName === "SELECT" && usable(s) && !e.ctrlKey && !e.metaKey && (["Enter", " ", "ArrowDown", "ArrowUp", "F4"].includes(e.key) || e.key.length === 1)) { e.preventDefault(); open(s, false); if (e.key.length === 1 && e.key !== " ") find(e.key); } return; }
    const k = e.key;
    if (k === "Tab") return close(true);
    if (k === "Escape") { e.preventDefault(); e.stopPropagation(); return close(true); }
    if (k === "Enter" || (k === " " && !typed)) { e.preventDefault(); return pick(at); }
    if (k === "ArrowDown") move(step(at, 1)); else if (k === "ArrowUp") move(step(at, -1)); else if (k === "Home") move(step(-1, 1)); else if (k === "End") move(step(items.length, -1));
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey) find(k); else return;
    e.preventDefault();
  }, true);
  function find(ch) {
    clearTimeout(typedT); typedT = setTimeout(() => { typed = ""; }, 700); typed += ch.toLowerCase();
    let i = items.findIndex((x) => !x.off && x.text.startsWith(typed)); if (i < 0) i = items.findIndex((x) => !x.off && x.text.includes(typed)); if (i >= 0) move(i);
  }

  /* choosing and closing */
  document.addEventListener("pointerdown", (e) => { if (sel && !list.contains(e.target) && e.target !== sel) close(); }, true);
  document.addEventListener("click", (e) => { if (!list || !list.contains(e.target)) return; e.stopPropagation(); const d = e.target.closest(".zlist__o"); if (d) pick(items.findIndex((x) => x.d === d)); }, true);
  document.addEventListener("pointermove", (e) => { if (!list || e.pointerType === "touch") return; const d = e.target.closest && e.target.closest(".zlist__o"); if (d && list.contains(d)) { const i = items.findIndex((x) => x.d === d); if (i !== at && !items[i].off) move(i, false); } }, { passive: true });
  addEventListener("scroll", (e) => { if (sel && e.target !== list) place(); }, { capture: true, passive: true });
  addEventListener("resize", () => close());
})();
