/* Finds the full journal name behind a shortened one. On unless you turn it off on the data page.
   Sends the paper's title and first author to Crossref, one request at a time as Crossref asks. */
"use strict";
var EJBCrossref = (() => {
  const GAP = 1100, KEEP = 3000;
  let line = Promise.resolve(), pauseUntil = 0, names = null;
  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function allowed() { return (await browser.storage.local.get("exactOff")).exactOff !== true; }
  async function cache() {
    if (!names) names = new Map((await browser.storage.local.get("names")).names || []);
    return names;
  }
  async function ask(q) {
    const u = new URL("https://api.crossref.org/works");
    u.searchParams.set("query.bibliographic", q.title);
    if (q.author) u.searchParams.set("query.author", q.author);
    u.searchParams.set("rows", "5");
    u.searchParams.set("select", "title,container-title,ISSN,issued");
    const r = await fetch(u, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000) });
    if (r.status === 429) pauseUntil = Date.now() + 60000;
    if (!r.ok) throw new Error("Crossref answered " + r.status);
    return (await r.json()).message.items;
  }
  /* Resolves to {j}, {name} for a journal outside your lists, or null. */
  function resolve(ix, q) {
    const job = line.then(async () => {
      const c = await cache(), key = EJB.norm(q.title) + "|" + EJB.norm(q.venue);
      if (!c.has(key)) {
        if (Date.now() < pauseUntil || !(await allowed())) return null;
        const t = Date.now();
        try { const f = EJB.fromWorks(ix, q, await ask(q)); c.set(key, f ? (f.j ? f.j.t : f.name) : ""); }
        catch (e) { console.warn("Econ Journal Badge:", e.message); await wait(GAP); return null; }
        while (c.size > KEEP) c.delete(c.keys().next().value);
        await browser.storage.local.set({ names: [...c] });
        await wait(Math.max(0, GAP - (Date.now() - t)));
      }
      const full = c.get(key);
      if (!full) return null;
      const j = EJB.lookup(ix, q.venue).hits?.find(x => x.t === full);
      return j ? { j } : { name: full };
    });
    line = job.catch(() => {});
    return job;
  }
  return { allowed, resolve };
})();
