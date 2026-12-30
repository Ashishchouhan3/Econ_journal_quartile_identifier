/* Keeps the Scimago list current. Scimago refuses background requests, so this runs on its own page while you have it open. */
"use strict";
var EJBSync = (() => {
  const SITE = "https://www.scimagojr.com/journalrank.php";
  const when = t => new Date(t).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  /* Reads a ranking page: the year, the Scopus date and each journal's id and SJR. */
  function readPage(doc) {
    const text = doc.body ? doc.body.textContent : "";
    const year = (text.match(/Total Docs\.\s*\((\d{4})\)/) || [])[1];
    const asof = (text.match(/data as of\s+([A-Z][a-z]+ \d{4})/) || [])[1] || "";
    const rows = [];
    for (const tr of doc.querySelectorAll("tr")) {
      const a = tr.querySelector('a[href*="tip=sid"]');
      const id = a && (a.getAttribute("href").match(/[?&]q=(\d+)/) || [])[1];
      const sjr = [...tr.cells].map(c => c.textContent.trim().match(/^([\d.,]+)\s*Q[1-4]$/)).find(Boolean);
      if (id && sjr) rows.push({ id, s: Number(sjr[1].replace(/,/g, "")) });
    }
    return year && rows.length ? { year: Number(year), asof, rows } : null;
  }

  /* Null when the page shows an older year than the stored list, which says nothing about being current. */
  function compare(page, scimago) {
    const had = scimago.year || 0;
    if (page.year < had) return null;
    const mine = new Map(scimago.rows.map(j => [j.id, j.s]));
    const differ = page.rows.filter(r => mine.get(r.id) == null || Math.abs(mine.get(r.id) - r.s) > 0.0006).length;
    return { state: page.year > had ? "newer" : differ ? "revised" : "current", year: page.year, had, asof: page.asof, compared: page.rows.length, differ, at: Date.now() };
  }

  /* Called in the background with what the open Scimago page shows. */
  async function check(page) {
    const mine = await EJBData.scimago(), c = mine && page && compare(page, mine);
    if (c) await browser.storage.local.set({ check: c });
    return c || null;
  }

  const needsLook = c => !!c && (c.state === "newer" || c.state === "revised");
  /* Scimago publishes each year's ranking in the spring after next New Year. By June it should be out. */
  const overdue = year => !!year && Date.now() > Date.UTC(year + 2, 5, 1);
  function describe(c) {
    if (!c || c.state === "failed") return "";
    if (c.state === "newer") return `Scimago has published ${c.year} data. Your list is from ${c.had || "an unknown year"}.`;
    if (c.state === "revised") return `${c.differ} of the ${c.compared} journals checked differ from your list. Update to get the revised values.`;
    return `Up to date. All ${c.compared} journals on the page checked matched Scimago on ${when(c.at)}${c.asof ? " (Scopus data as of " + c.asof + ")" : ""}.`;
  }

  function changes(old, now, subject) {
    if (!old || old.year === now.year) return null;
    const q = j => { const h = EJB.headline(j, subject); return h.kind === "main" ? h.q : ""; };
    const was = new Map(old.rows.map(j => [j.id, q(j)]));
    const list = now.rows.map(j => ({ t: j.t, a: was.get(j.id), b: q(j) })).filter(x => x.a && x.b && x.a !== x.b).sort((x, y) => x.t.localeCompare(y.t));
    return { subject, from: old.year, to: now.year, list };
  }

  async function store(d) {
    const old = await EJBData.scimago();
    if (old && old.year && d.year < old.year) throw new Error("That file is older than the list you have.");
    await browser.storage.local.set({ scimago: { ...d, at: Date.now() }, changes: changes(old, d, await EJBData.subject()), check: null });
  }

  /* Only called on Scimago's page. content.fetch sends the request the way the page itself would. */
  async function download() {
    const byHand = "Click Download data on this page, then choose that file on the extension's data page. Your current list is unchanged.";
    let text;
    try {
      const r = await (typeof content !== "undefined" && content.fetch ? content.fetch(SITE + "?out=xls") : fetch(SITE + "?out=xls"));
      if (!r.ok) throw new Error();
      text = await r.text();
    } catch (e) { throw new Error("Scimago refused the download. " + byHand); }
    if (/^\s*</.test(text)) throw new Error("Scimago did not send the file. " + byHand);
    const d = EJB.parseScimago(EJB.parseCSV(text));
    if (d.rows.length < 10000) throw new Error("The file looks incomplete. " + byHand);
    return d;
  }
  return { SITE, readPage, compare, check, needsLook, overdue, describe, store, download, changes };
})();
