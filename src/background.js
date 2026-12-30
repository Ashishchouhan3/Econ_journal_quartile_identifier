"use strict";
let ready = null;
function getIndex() {
  if (!ready) ready = browser.storage.local.get(["scimago", "abdc"]).then(s => (s.scimago || s.abdc ? EJB.buildIndex(s.scimago, s.abdc) : null))
    .catch(e => { ready = null; throw e; });
  return ready;
}
browser.storage.onChanged.addListener(c => {
  if (c.scimago || c.abdc) ready = null;
  if (c.check) flag(c.check.newValue);
});
/* A small ! on the toolbar icon means Scimago has something newer. */
function flag(c) {
  const on = !!c && (c.state === "newer" || c.state === "revised");
  browser.browserAction.setBadgeText({ text: on ? "!" : "" });
  browser.browserAction.setBadgeBackgroundColor({ color: "#a3231a" });
  browser.browserAction.setTitle({ title: on ? "Econ Journal Badge: newer Scimago data is available" : "Econ Journal Badge" });
}
browser.storage.local.get("check").then(s => flag(s.check));
EJBSync.checkIfDue();
browser.runtime.onInstalled.addListener(d => { if (d.reason === "install") browser.runtime.openOptionsPage(); });
browser.runtime.onMessage.addListener(async m => {
  if (m.type === "open") { await browser.runtime.openOptionsPage(); return true; }
  EJBSync.checkIfDue();
  const ix = await getIndex();
  if (!ix) return { empty: true };
  if (m.type === "lookup") return { results: m.lines.map(({ text, profile }) => {
    const venue = profile ? EJB.venueFromProfile(text) : EJB.venueFromResult(text);
    if (!venue) return null;
    const r = EJB.lookup(ix, venue);
    return { venue, status: r.status, total: r.total || 0, hits: (r.hits || []).slice(0, 8).map(j => EJB.view(ix, j)) };
  }) };
  if (m.type === "search") return { hits: EJB.search(ix, m.q).map(j => EJB.view(ix, j)) };
});
