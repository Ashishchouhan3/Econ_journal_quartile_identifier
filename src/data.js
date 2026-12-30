/* Where the lists come from. Scimago ships with the extension. ABDC is fetched from abdc.edu.au by each browser, for economics and business subjects. */
"use strict";
var EJBData = (() => {
  const PAGE = "https://abdc.edu.au/abdc-journal-quality-list/";
  const DAY = 864e5;
  let bundle = null, busy = null;

  function bundled() {
    if (!bundle) bundle = fetch(browser.runtime.getURL("data/scimago.json")).then(r => r.json()).then(EJB.unpack).catch(() => null);
    return bundle;
  }
  /* A list you loaded yourself is used until a newer one ships. */
  async function scimago() {
    const [b, s] = [await bundled(), (await browser.storage.local.get("scimago")).scimago];
    return s && (!b || (s.at || 0) > b.at) ? s : b;
  }
  /* The Scimago category whose quartile goes on the tag. */
  async function subject() { return (await browser.storage.local.get("subject")).subject || ""; }
  /* Only where the subject calls for it. */
  async function abdc() { return EJB.usesAbdc(await subject()) ? (await browser.storage.local.get("abdc")).abdc : null; }
  async function get(url) {
    const r = await fetch(url, { credentials: "omit", signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`ABDC refused the request (code ${r.status}).`);
    return r;
  }
  function findLink(html) {
    const links = [...html.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(m => { try { return new URL(EJBXlsx.decode(m[1] || m[2] || ""), PAGE); } catch (e) { return null; } });
    const u = links.find(u => u && u.protocol === "https:" && u.hostname === "abdc.edu.au" && /JQL|quality-list/i.test(u.pathname) && /\.xlsx$/i.test(u.pathname));
    return u ? u.href : null;
  }
  async function fetchAbdc() {
    const link = findLink(await (await get(PAGE)).text());
    if (!link) throw new Error("The list was not found on ABDC's page.");
    const { abdc } = await browser.storage.local.get("abdc");
    if (!abdc || abdc.src !== link) {
      const d = EJB.parseABDC(await EJBXlsx.newestSheet(await (await get(link)).arrayBuffer()));
      if (d.rows.length < 1000) throw new Error("The ABDC file looks incomplete.");
      await browser.storage.local.set({ abdc: { ...d, src: link } });
    }
  }
  /* Tries at once after installing, then looks for a new list every 30 days, or daily after a failure. */
  function abdcIfDue(force) {
    if (!busy) busy = (async () => {
      if (!EJB.usesAbdc(await subject())) return;
      const { abdcTry: t } = await browser.storage.local.get("abdcTry");
      if (!force && t && Date.now() - t.at < (t.error ? DAY : 30 * DAY)) return;
      let error = "";
      try { await fetchAbdc(); } catch (e) { error = e.message || "ABDC could not be reached."; }
      await browser.storage.local.set({ abdcTry: { at: Date.now(), error } });
    })().catch(e => console.error("Journal Quartile Rank:", e)).finally(() => { busy = null; });
    return busy;
  }
  return { scimago, subject, abdc, abdcIfDue, findLink };
})();
