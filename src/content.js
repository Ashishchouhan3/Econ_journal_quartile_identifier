"use strict";
(() => {
  const seen = new WeakSet();
  let running = false, again = false, told = false;

  function collect() {
    const out = [];
    for (const e of document.querySelectorAll(".gs_ri .gs_a")) if (!seen.has(e)) out.push({ e, text: e.textContent, profile: false });
    for (const tr of document.querySelectorAll("tr.gsc_a_tr")) {
      const e = tr.querySelectorAll(".gs_gray")[1];
      if (e && e.textContent.trim() && !seen.has(e)) out.push({ e, text: e.textContent, profile: true });
    }
    return out;
  }
  async function run() {
    if (running) { again = true; return; }
    running = true;
    try {
      const items = collect();
      if (!items.length) return;
      const r = await browser.runtime.sendMessage({ type: "lookup", lines: items.map(({ text, profile }) => ({ text, profile })) });
      if (!r) return;
      if (r.empty) {
        if (told) return;
        told = true;
        const d = EJBBadge.el("div", "ejb"), b = EJBBadge.el("button", "", "Load journal data");
        b.type = "button"; b.addEventListener("click", () => browser.runtime.sendMessage({ type: "open" }));
        d.append("Econ Journal Badge has no journal data yet. ", b);
        items[0].e.before(d);
        return;
      }
      items.forEach((it, i) => { seen.add(it.e); if (r.results[i]) it.e.after(EJBBadge.fromLookup(r.results[i])); });
    } catch (e) { console.error("Econ Journal Badge:", e); }
    finally { running = false; if (again) { again = false; run(); } }
  }
  run();
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 200); }).observe(document.body, { childList: true, subtree: true });
})();
