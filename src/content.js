"use strict";
(() => {
  const seen = new WeakSet();
  let running = false, again = false, told = false;

  /* The paper's title, link and year, used only to work out a shortened journal name. */
  const clean = e => (e ? e.textContent.trim() : "");
  function collect() {
    const out = [];
    for (const e of document.querySelectorAll(".gs_ri .gs_a")) if (!seen.has(e)) {
      const box = e.closest(".gs_ri"), a = box.querySelector(".gs_rt a");
      out.push({ e, text: e.textContent, profile: false, url: a ? a.href : "", title: clean(a) || clean(box.querySelector(".gs_rt")).replace(/^(\[[^\]]*\]\s*)+/, "") });
    }
    for (const tr of document.querySelectorAll("tr.gsc_a_tr")) {
      const e = tr.querySelectorAll(".gs_gray")[1];
      if (e && e.textContent.trim() && !seen.has(e)) out.push({ e, text: e.textContent, profile: true, url: "", title: clean(tr.querySelector(".gsc_a_at")) });
    }
    return out;
  }
  const NOT_A_JOURNAL = /ssrn|arxiv|nber|national bureau|working paper|discussion paper|available at|thesis|dissertation|repec|mimeo|preprint|\bbooks?\b/i;
  const WHY = { busy: "Crossref did not answer. Reload the page to try again.", none: "Crossref could not confirm which journal this is.", off: "" };
  async function nameIt(it, r, node) {
    const years = it.text.match(/\b(1[89]|20)\d{2}\b/g);
    let a;
    try { a = await browser.runtime.sendMessage({ type: "resolve", q: { venue: r.venue, title: it.title, url: it.url, unlisted: r.status === "none", year: years ? Number(years[years.length - 1]) : null } }); }
    catch (e) { console.error("Journal Quartile Rank:", e); }
    a = a || { fail: "busy" };
    if (r.status === "none" && !a.j) return;
    if (!node.isConnected) return;
    node.replaceWith(EJBBadge.fromLookup(a.j ? { status: "exact", hits: [a.j], note: r.status === "none" ? `Scholar writes the name as "${r.venue}". Crossref confirmed the journal.` : "Scholar shortened this name. Crossref confirmed the journal." } : a.name ? { status: "none", venue: a.name, full: a.name } : r.fits === 1 ? { ...r, status: "likely", hits: r.hits.slice(0, 1) } : { ...r, why: WHY[a.fail] }));
  }
  async function run() {
    if (running) { again = true; return; }
    running = true;
    try {
      const items = collect();
      if (!items.length) return;
      const r = await browser.runtime.sendMessage({ type: "lookup", lines: items.map(({ text, profile, url }) => ({ text, profile, url })) });
      if (!r) return;
      if (r.empty) {
        if (told) return;
        told = true;
        const d = EJBBadge.el("div", "ejb"), b = EJBBadge.el("button", "", "Open journal data");
        b.type = "button"; b.addEventListener("click", () => browser.runtime.sendMessage({ type: "open" }));
        d.append("Journal Quartile Rank has no journal data yet. ", b);
        items[0].e.before(d);
        return;
      }
      items.forEach((it, i) => {
        seen.add(it.e);
        const f = r.results[i];
        if (!f) return;
        if (f.status === "none" && r.exactNames && (it.title || it.url) && !NOT_A_JOURNAL.test(f.venue)) {
          const node = EJBBadge.fromLookup(f);
          it.e.after(node);
          nameIt(it, f, node);
          return;
        }
        const ask = f.status === "many" && r.exactNames && (it.title || it.url);
        if (f.by === "link") f.note = "Identified from the paper's link.";
        const guess = f.fits === 1 ? { ...f, status: "likely", hits: f.hits.slice(0, 1) } : f;
        const node = ask ? EJBBadge.waiting() : EJBBadge.fromLookup(guess);
        it.e.after(node);
        if (ask) nameIt(it, f, node);
      });
    } catch (e) { console.error("Journal Quartile Rank:", e); }
    finally { running = false; if (again) { again = false; run(); } }
  }
  run();
  let t = null;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(run, 200); }).observe(document.body, { childList: true, subtree: true });
})();
