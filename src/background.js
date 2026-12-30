"use strict";
const toolbar = browser.action || browser.browserAction;
let ready = null;
function getIndex() {
  if (!ready) ready = Promise.all([EJBData.scimago(), EJBData.abdc(), EJBData.subject()]).then(([s, a, f]) => (s || a ? EJB.buildIndex(s, a, f) : null))
    .catch(e => { ready = null; throw e; });
  return ready;
}
browser.storage.onChanged.addListener(c => {
  if (c.scimago || c.abdc || c.subject) ready = null;
  if (c.check || c.scimago) flag();
  if (c.subject) EJBData.abdcIfDue();
});
/* A small ! on the toolbar icon means a newer Scimago ranking is out, or should be by now. */
async function flag() {
  const { check } = await browser.storage.local.get("check"), mine = await EJBData.scimago();
  const on = EJBSync.needsLook(check) || EJBSync.overdue(mine && mine.year);
  toolbar.setBadgeText({ text: on ? "!" : "" });
  toolbar.setBadgeBackgroundColor({ color: "#a3231a" });
  toolbar.setTitle({ title: on ? "Journal Quartile Rank: newer Scimago data may be available" : "Journal Quartile Rank" });
}
flag();
EJBData.abdcIfDue();
/* A check made against an earlier list says nothing about the one that just shipped. */
browser.runtime.onInstalled.addListener(d => {
  browser.storage.local.remove("check").then(flag);
  if (d.reason === "install") browser.runtime.openOptionsPage();
  /* Before 1.6 the extension was made for economics, so those who had it keep that subject. */
  const [major, minor] = String(d.previousVersion || "9").split(".").map(Number);
  if (d.reason === "update" && (major < 1 || (major === 1 && minor < 6)))
    browser.storage.local.get("subject").then(s => { if (s.subject === undefined) browser.storage.local.set({ subject: EJB.ECON }); });
});
async function answer(m) {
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
}
browser.runtime.onMessage.addListener((m, sender, send) => {
  answer(m).then(send, e => { console.error("Journal Quartile Rank:", e); send(null); });
  return true;
});
