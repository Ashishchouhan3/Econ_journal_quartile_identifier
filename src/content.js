"use strict";
(() => {
  const seen = new WeakSet();
  let running = false, again = false, told = false;

  /* The paper's title, first author and year, used only to look up a shortened journal name. */
  const clean = e => (e ? e.textContent.trim() : "");
  function collect() {
    const out = [];
    for (const e of document.querySelectorAll(".gs_ri .gs_a")) if (!seen.has(e)) {
      const box = e.closest(".gs_ri"), text = e.textContent;
      const title = clean(box.querySelector(".gs_rt a")) || clean(box.querySelector(".gs_rt")).replace(/^(\[[^\]]*\]\s*)+/, "");
      out.push({ e, text, profile: false, title, author: text.replace(/\u00a0/g, " ").split(/\s+-\s+/)[0].split(",")[0].replace(/\u2026/g, "").trim() });
    }
    for (const tr of document.querySelectorAll("tr.gsc_a_tr")) {
      const g = tr.querySelectorAll(".gs_gray"), e = g[1];
      if (e && e.textContent.trim() && !seen.has(e)) out.push({ e, text: e.textContent, profile: true, title: clean(tr.querySelector(".gsc_a_at")), author: clean(g[0]).split(",")[0] });
    }
    return out;
  }
  async function nameIt(it, r, node) {
    const years = it.text.match(/\b(1[89]|20)\d{2}\b/g);
    const a = await browser.runtime.sendMessage({ type: "resolve", q: { venue: r.venue, title: it.title, author: it.author, year: years ? Number(years[years.length - 1]) : null } });
    if (!a || !node.isConnected) return;
    node.replaceWith(EJBBadge.fromLookup(a.j ? { status: "exact", hits: [a.j], note: "Scholar shortened this name. Crossref confirmed the journal from the paper." } : { status: "none", venue: a.name, full: a.name }));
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
        const d = EJBBadge.el("div", "ejb"), b = EJBBadge.el("button", "", "Open journal data");
        b.type = "button"; b.addEventListener("click", () => browser.runtime.sendMessage({ type: "open" }));
        d.append("Econ Journal Badge has no journal data yet. ", b);
        items[0].e.before(d);
        return;
      }
      items.forEach((it, i) => {
        seen.add(it.e);
        const f = r.results[i];
        if (!f) return;
        const node = EJBBadge.fromLookup(f);
        it.e.after(node);
        if (f.status === "many" && r.exactNames && it.title) nameIt(it, f, node).catch(e => console.error("Econ Journal Badge:", e));
      });
    } catch (e) { console.error("Econ Journal Badge:", e); }
    finally { running = false; if (again) { again = false; run(); } }
  }
  run();
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 200); }).observe(document.body, { childList: true, subtree: true });
})();
