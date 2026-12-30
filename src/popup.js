"use strict";
const q = document.getElementById("q"), out = document.getElementById("out");
document.getElementById("open").addEventListener("click", async () => { await browser.runtime.sendMessage({ type: "open" }); window.close(); });
let n = 0;
async function go() {
  const me = ++n, r = await browser.runtime.sendMessage({ type: "search", q: q.value });
  if (me !== n) return;
  out.replaceChildren();
  if (r.empty) { out.textContent = "No journal data yet. Open the page below to load it."; return; }
  if (q.value.trim().length > 1 && !r.hits.length) out.textContent = "No journal found in your files.";
  for (const j of r.hits) { const d = EJBBadge.el("div", "hit"); d.append(EJBBadge.el("div", "ejb-title", j.t), EJBBadge.badge(j)); out.append(d); }
}
q.addEventListener("input", go); go();
