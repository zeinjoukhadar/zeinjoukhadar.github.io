/* Visit counts for the dashboard's «الإحصائيات» tab.
   The site has no server, so the numbers are kept by a free public counter (Abacus). It only ever receives the name of a
   counter, such as "visit": no name, no text, no cookie, nothing about the visitor. If it is down, the site is not affected. */
/* The file is not called "stats" because ad blockers would stop it. */
window.ZJ_STATS = (() => {
  "use strict";
  const HOST = "https://abacus.jasoncameron.dev", SPACE = "s-d71f9edd7835", START = "2026-12-28";
  const day = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Damascus" });      // 2026-12-28
  const has = (box, k) => { try { return !!window[box].getItem(k); } catch { return false; } };

  /* only real visitors of the published site: not Zein's own device, the previews, a local copy or automatic browsers */
  const real = location.hostname === "zeinjoukhadar.github.io" && !/[?&](embed|preview)=1/.test(location.search) && !/admin(\.html)?\/?$/.test(location.pathname)
    && !navigator.webdriver && !["zjMine", "zjAdmin", "zjLock"].some((k) => has("localStorage", k));
  const up = (k) => fetch(`${HOST}/hit/${SPACE}/${k}`, { mode: "no-cors", cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true }).catch(() => {});

  /* the same thing counts once per open tab, so refreshing the page does not raise the numbers */
  let done = []; try { done = JSON.parse(sessionStorage.getItem("zjCounted")) || []; } catch { /* storage blocked */ }
  function hit(k, about = "") {
    const id = k + about; if (!real || done.includes(id)) return false;
    done.push(id); try { sessionStorage.setItem("zjCounted", JSON.stringify(done)); } catch { /* storage blocked */ }
    up(k); return true;
  }
  if (!/\/review\//.test(location.pathname) && !has("sessionStorage", "zjOnlyReview") && hit("visit")) up("day." + day());
  if (real) document.addEventListener("click", (e) => { if (e.target.closest('a[href*="wa.me/"]')) hit("whatsapp"); });

  /* reading, for the dashboard. The counter allows 30 questions every 10 seconds. */
  const asked = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function read(k) {
    for (let i = 0; i < 4; i++) {
      for (;;) { const now = Date.now(); while (asked.length && now - asked[0] > 10500) asked.shift(); if (asked.length < 24) break; await wait(asked[0] + 10600 - now); }
      asked.push(Date.now());
      const r = await fetch(`${HOST}/get/${SPACE}/${k}`, { cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
      if (r.status === 404) return 0;                       // nothing counted yet
      if (r.ok) return +(await r.json()).value || 0;
      if (r.status !== 429) throw r.status;
      await wait(10500);
    }
    throw 429;
  }
  return { hit, read, day, START };
})();
