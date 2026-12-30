/* Keeps the Scimago list current. Only scimagojr.com is contacted, and nothing about your browsing is sent. */
"use strict";
var EJBSync = (() => {
  const SITE = "https://www.scimagojr.com/journalrank.php";
  const DAY = 864e5;

  async function get(url, ms) {
    let r;
    try { r = await fetch(url, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(ms) }); }
    catch (e) { throw new Error("Scimago could not be reached."); }
    if (!r.ok) throw new Error(`Scimago refused the request (code ${r.status}).`);
    return r.text();
  }

  /* Reads the ranking page: the year, the Scopus date and each journal's id, name and SJR. */
  function readPage(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const text = doc.body ? doc.body.textContent : "";
    const year = (text.match(/Total Docs\.\s*\((\d{4})\)/) || [])[1];
    const asof = (text.match(/data as of\s+([A-Z][a-z]+ \d{4})/) || [])[1] || "";
    const rows = [];
    for (const tr of doc.querySelectorAll("tr")) {
      const a = tr.querySelector('a[href*="tip=sid"]');
      const id = a && (a.getAttribute("href").match(/[?&]q=(\d+)/) || [])[1];
      const sjr = [...tr.cells].map(c => c.textContent.trim().match(/^([\d.,]+)\s*Q[1-4]$/)).find(Boolean);
      if (id && sjr) rows.push({ id, t: a.textContent.trim(), s: Number(sjr[1].replace(/,/g, "")) });
    }
    if (!year || rows.length < 10) throw new Error("Scimago's page could not be read. It may be asking for a browser check, so open the site once and try again.");
    return { year: Number(year), asof, rows };
  }

  function compare(page, scimago) {
    const mine = new Map(scimago.rows.map(j => [j.id, j.s]));
    const differ = page.rows.filter(r => mine.get(r.id) == null || Math.abs(mine.get(r.id) - r.s) > 0.0006).length;
    const state = page.year > (scimago.year || 0) ? "newer" : page.year === scimago.year && differ ? "revised" : "current";
    return { state, year: page.year, had: scimago.year, asof: page.asof, compared: page.rows.length, differ };
  }

  async function check() {
    const { scimago } = await browser.storage.local.get("scimago");
    if (!scimago) return null;
    let c;
    try { c = compare(readPage(await get(SITE + "?category=2002", 30000)), scimago); }
    catch (e) { c = { state: "failed", error: e.message }; }
    c.at = Date.now();
    await browser.storage.local.set({ check: c });
    return c;
  }

  /* Once a week, or the next day after a failed try. */
  let checking = null;
  function checkIfDue() {
    if (!checking) checking = browser.storage.local.get("check").then(({ check: c }) => {
      if (!c || Date.now() - c.at > (c.state === "failed" ? DAY : 7 * DAY)) return check();
    }).catch(e => console.error("Econ Journal Badge:", e)).finally(() => { setTimeout(() => { checking = null; }, 60000); });
    return checking;
  }

  function changes(old, now) {
    if (!old || old.year === now.year) return null;
    const q = j => (j.ca.find(c => c[0] === EJB.ECON) || [])[1];
    const was = new Map(old.rows.map(j => [j.id, q(j)]));
    const list = now.rows.map(j => ({ t: j.t, a: was.get(j.id), b: q(j) })).filter(x => x.a && x.b && x.a !== x.b).sort((x, y) => x.t.localeCompare(y.t));
    return { from: old.year, to: now.year, list };
  }

  async function store(d) {
    const { scimago: old, changes: before } = await browser.storage.local.get(["scimago", "changes"]);
    await browser.storage.local.set({ scimago: d, changes: changes(old, d) || before || null });
    await check();
  }

  async function update() {
    const text = await get(SITE + "?out=xls", 180000);
    if (/^\s*</.test(text)) throw new Error("Scimago sent a web page instead of the file. Download the CSV from the site and choose it here. Your current data is unchanged.");
    const d = EJB.parseScimago(EJB.parseCSV(text));
    const { scimago: old } = await browser.storage.local.get("scimago");
    if (d.rows.length < 10000 || (old && old.year && d.year < old.year)) throw new Error("The file from Scimago looks incomplete, so your current data was kept.");
    await store(d);
    return d.rows.length;
  }
  return { check, checkIfDue, update, store, readPage, compare, changes };
})();
