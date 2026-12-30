"use strict";
let ready = null;
function getIndex() {
  if (!ready) ready = Promise.all([EJBData.scimago(), browser.storage.local.get("abdc")]).then(([s, a]) => (s || a.abdc ? EJB.buildIndex(s, a.abdc) : null))
    .catch(e => { ready = null; throw e; });
  return ready;
}
browser.storage.onChanged.addListener(c => {
  if (c.scimago || c.abdc) ready = null;
  if (c.check || c.scimago) flag();
});
/* A small ! on the toolbar icon means a newer Scimago ranking is out, or should be by now. */
async function flag() {
  const { check } = await browser.storage.local.get("check"), mine = await EJBData.scimago();
  const on = EJBSync.needsLook(check) || EJBSync.overdue(mine && mine.year);
  browser.browserAction.setBadgeText({ text: on ? "!" : "" });
  browser.browserAction.setBadgeBackgroundColor({ color: "#a3231a" });
  browser.browserAction.setTitle({ title: on ? "Econ Journal Badge: newer Scimago data may be available" : "Econ Journal Badge" });
}
flag();
EJBData.abdcIfDue();
/* A check made against an earlier list says nothing about the one that just shipped. */
browser.runtime.onInstalled.addListener(() => browser.storage.local.remove("check").then(flag));
browser.runtime.onMessage.addListener(async m => {
  if (m.type === "open") { await browser.runtime.openOptionsPage(); return true; }
  if (m.type === "check") return EJBSync.check(m.page);
  if (m.type === "store") { try { await EJBSync.store(m.d); return {}; } catch (e) { return { error: e.message }; } }
  if (m.type === "abdc") { await EJBData.abdcIfDue(true); return true; }
  const ix = await getIndex();
  if (!ix) return { empty: true };
  const learned = await EJBCrossref.codes();
  if (m.type === "lookup") return { exactNames: await EJBCrossref.allowed(), results: m.lines.map(({ text, profile, url }) => {
    const venue = profile ? EJB.venueFromProfile(text) : EJB.venueFromResult(text);
    if (!venue) return null;
    const r = EJB.byPublisher(EJB.withUrl(ix, EJB.lookup(ix, venue), url, venue, learned), text);
    return { venue, by: r.by, fits: r.fits || 0, status: r.status, total: r.total || 0, hits: (r.hits || []).slice(0, 8).map(j => EJB.view(ix, j)) };
  }) };
  if (m.type === "resolve") {
    const r = await EJBCrossref.resolve(ix, m.q);
    return r.j ? { j: EJB.view(ix, r.j) } : r;
  }
  if (m.type === "search") return { hits: EJB.search(ix, m.q).map(j => EJB.view(ix, j)) };
});
