/* Runs on Scimago's ranking pages. Compares the open page with your list, and loads the full list when asked. */
"use strict";
(async () => {
  const want = location.hash;
  if (/^#econ-badge/.test(want)) history.replaceState(null, "", location.pathname + location.search);
  const check = () => browser.runtime.sendMessage({ type: "check", page: EJBSync.readPage(document) });
  let bar = null;
  function show(text, button) {
    if (!bar) { bar = document.createElement("div"); bar.className = "ejb-bar"; bar.setAttribute("role", "status"); document.body.append(bar); }
    bar.replaceChildren(Object.assign(document.createElement("strong"), { textContent: "Econ Journal Badge" }), Object.assign(document.createElement("p"), { textContent: text }));
    if (button) { const b = Object.assign(document.createElement("button"), { type: "button", textContent: "Update my list" }); b.addEventListener("click", update); bar.append(b); }
  }
  async function update() {
    show("Downloading the full list. This can take a minute.");
    try {
      const d = await EJBSync.download();
      const r = await browser.runtime.sendMessage({ type: "store", d });
      if (r.error) throw new Error(r.error);
      const c = await check();
      show(`Loaded ${d.rows.length.toLocaleString("en-US")} journals${d.year ? ", " + d.year + " data" : ""}. ${c && c.state === "current" ? "They match this page. " : ""}Reload any open Scholar tab to use them.`);
    } catch (e) { show(e.message); }
  }
  try {
    if (want === "#econ-badge-update") return await update();
    const c = await check();
    if (c && EJBSync.needsLook(c)) show(EJBSync.describe(c), true);
    else if (want === "#econ-badge-check") show(c ? EJBSync.describe(c) : "This page could not be compared with your list.");
  } catch (e) { console.error("Econ Journal Badge:", e); }
})();
