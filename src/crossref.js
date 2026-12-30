/* Finds the full journal name behind a shortened one. On unless you turn it off on the data page.
   Papers whose link holds a DOI are looked up together in one request. The rest are searched by title, one at a time as Crossref asks. */
"use strict";
var EJBCrossref = (() => {
  const API = "https://api.crossref.org/works", FIELDS = "DOI,title,container-title,ISSN,issued", KEEP = 3000;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let line = Promise.resolve(), names = null, batch = null;

  async function allowed() { return (await browser.storage.local.get("exactOff")).exactOff !== true; }
  /* Shared by every lookup, including those that start at the same moment. */
  function cache() {
    if (!names) names = browser.storage.local.get("journalNames").then(s => new Map(s.journalNames || []));
    return names;
  }
  async function remember(key, value) {
    const c = await cache();
    c.set(key, value);
    while (c.size > KEEP) c.delete(c.keys().next().value);
    await browser.storage.local.set({ journalNames: [...c] });
  }

  /* Journal codes found in the DOIs of confirmed papers, so the next paper from that journal needs no request. */
  let known = null;
  function codes() {
    if (!known) known = browser.storage.local.get("journalCodes").then(s => new Map(s.journalCodes || []));
    return known;
  }
  async function learn(doi, title) {
    const code = EJB.codeFromDoi(doi), k = await codes();
    if (!code || k.get(code) === title) return;
    k.set(code, title);
    await browser.storage.local.set({ journalCodes: [...k] });
  }

  /* One request at a time, at most one a second. Tries again when Crossref is busy or slow. */
  function ask(params) {
    const job = line.then(async () => {
      for (let n = 0; ; n++) {
        const start = Date.now();
        let retry = 5000;
        try {
          const r = await fetch(API + "?" + new URLSearchParams({ ...params, select: FIELDS }), { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(25000) });
          if (r.ok) { const items = (await r.json()).message.items; await wait(Math.max(0, 1100 - (Date.now() - start))); return items; }
          if (r.status !== 429 && r.status < 500) throw Object.assign(new Error("Crossref answered " + r.status), { final: true });
          retry = 10000;
        } catch (e) { if (e.final || n >= 2) throw e; }
        if (n >= 2) throw new Error("Crossref is busy");
        await wait(retry);
      }
    });
    line = job.catch(() => {});
    return job;
  }
  /* Gathers the DOIs of a page for a moment, then asks for all of them at once. */
  function byDoi(doi) {
    if (!batch || batch.dois.size >= 20) {
      const b = batch = { dois: new Set() };
      b.done = wait(150).then(() => { if (batch === b) batch = null; return ask({ filter: [...b.dois].map(d => "doi:" + d).join(","), rows: "20" }); })
        .then(items => new Map(items.map(w => [String(w.DOI).toLowerCase(), w])));
    }
    batch.dois.add(doi);
    return batch.done.then(m => m.get(doi) || null);
  }

  /* Gives {j}, {name} for a journal outside the lists, or {fail}. */
  async function resolve(ix, q) {
    const c = await cache(), doi = EJB.doiFromUrl(q.url), key = (doi || EJB.norm(q.title)) + "|" + EJB.norm(q.venue);
    if (!c.has(key)) {
      if (!(await allowed())) return { fail: "off" };
      try {
        if (q.unlisted) await wait(1500);
        const w = doi ? await byDoi(doi).catch(() => null) : await wait(400);
        const f = (w && EJB.fromWorks(ix, { ...q, sure: true }, [w])) || (q.title && EJB.fromWorks(ix, q, await ask({ "query.bibliographic": q.title, rows: "5" })));
        if (f && f.j) await learn(f.doi, f.j.t);
        await remember(key, f ? (f.j ? f.j.t : f.name) : "");
      } catch (e) { console.warn("Journal Quartile Rank:", e.message); return { fail: "busy" }; }
    }
    const full = c.get(key);
    if (!full) return { fail: "none" };
    const j = (ix.byName.get(EJB.norm(full)) || []).find(x => x.t === full);
    return j ? { j } : { name: full };
  }
  return { allowed, codes, resolve };
})();
