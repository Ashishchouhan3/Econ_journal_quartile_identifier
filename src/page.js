"use strict";
const $ = id => document.getElementById(id), { el, num } = EJBBadge;
let ix = null, shown = 100, sortKey = "s";

function say(t, bad) { $("msg").textContent = t; $("msg").className = bad ? "bad" : ""; }
async function load() {
  const s = await browser.storage.local.get(["scimago", "abdc", "check", "changes"]);
  status(s);
  if (s.scimago) $("sst").textContent = `${num(s.scimago.rows.length, 0)} journals${s.scimago.year ? ", " + s.scimago.year + " data" : ""}`
    + (s.scimago.rows.length < 10000 ? ". This looks like a filtered list. Shortened names on Scholar may be matched to the wrong journal, so load the full list if you can." : "");
  if (s.abdc) $("ast").textContent = `${num(s.abdc.rows.length, 0)} journals${s.abdc.year ? ", " + s.abdc.year + " list" : ""}`;
  $("browse").hidden = !s.scimago && !s.abdc;
  if ($("browse").hidden) return;
  ix = EJB.buildIndex(s.scimago, s.abdc);
  const names = [...new Set(ix.journals.flatMap(j => j.ca.map(c => c[0])))].sort(), keep = $("ff").value;
  $("ff").replaceChildren(new Option("All fields", ""), ...names.map(n => new Option(n, n)));
  $("ff").value = names.includes(keep) ? keep : names.includes(EJB.ECON) ? EJB.ECON : "";
  draw();
}
const when = t => new Date(t).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
function status(s) {
  const c = s.check, e = $("chk");
  $("now").hidden = !s.scimago;
  $("upd").textContent = s.scimago ? "Update from Scimago" : "Download from Scimago";
  e.className = c && s.scimago && (c.state === "newer" || c.state === "revised") ? "warn" : "";
  e.textContent = !s.scimago || !c ? "" :
    c.state === "newer" ? `Scimago has published ${c.year} data. Your file is from ${c.had || "an unknown year"}.` :
    c.state === "revised" ? `${c.differ} of the ${c.compared} journals checked differ from your file. Update to get the revised values.` :
    c.state === "current" ? `Up to date. The top ${c.compared} journals in Economics and Econometrics matched Scimago on ${when(c.at)}${c.asof ? " (Scopus data as of " + c.asof + ")" : ""}.` :
    `Could not check Scimago on ${when(c.at)}. ${c.error}`;
  const ch = s.changes, d = $("chg");
  d.hidden = !ch;
  if (ch) {
    d.querySelector("summary").textContent = `${ch.list.length} ${ch.list.length === 1 ? "journal" : "journals"} changed quartile in Economics and Econometrics${ch.from ? ` from ${ch.from} to ${ch.to}` : ""}`;
    d.querySelector("ul").replaceChildren(...ch.list.map(x => el("li", "", `${x.t}, ${x.a} to ${x.b}`)));
  }
}
function draw() {
  const f = $("ff").value, z = $("fz").value, a = $("fa").value, words = EJB.norm($("fq").value).split(" ").filter(Boolean);
  const quart = j => (f ? j.ca.find(c => c[0] === f) || [] : [0, EJB.headline(j).q])[1] || "";
  const rows = ix.journals.filter(j => (!f || j.ca.some(c => c[0] === f)) && (!z || quart(j) === z) && (!a || j.ab === a) && (!words.length || words.every(w => (" " + EJB.norm(j.t)).includes(" " + w))))
    .sort((x, y) => (y[sortKey] ?? -1) - (x[sortKey] ?? -1));
  $("count").textContent = `${num(rows.length, 0)} journals`;
  $("tb").replaceChildren(...rows.slice(0, shown).map((j, i) => {
    const tr = el("tr"), t = el("td"), q = quart(j), qd = el("td");
    t.append(el("div", "ejb-title", j.t), EJBBadge.badge(EJB.view(ix, j)));
    qd.append(el("span", "ejb-pill ejb-" + (q || "none").toLowerCase(), q || "\u2013"));
    tr.append(el("td", "n", i + 1), t, qd, el("td", "n", num(j.s, 3)), el("td", "", j.ab || "\u2013"), el("td", "n", num(j.h, 0)), el("td", "n", num(j.cd, 2)), el("td", "", j.p));
    return tr;
  }));
  $("more").hidden = rows.length <= shown;
}
async function busy(text, job) {
  $("upd").disabled = $("now").disabled = true;
  say(text);
  try { say(await job()); } catch (e) { say(e.message, true); }
  await load();
  $("upd").disabled = $("now").disabled = false;
}
async function take(input, key, parse) {
  const file = input.files[0];
  if (!file) return;
  say("Reading " + file.name);
  try { const d = await parse(file); if (key === "scimago") await EJBSync.store(d); else await browser.storage.local.set({ [key]: d }); await load(); say(`Loaded ${num(d.rows.length, 0)} journals. Reload any open Scholar tab to see them.`); }
  catch (e) { say(e.message, true); }
  input.value = "";
}
$("sf").addEventListener("change", e => take(e.target, "scimago", async f => EJB.parseScimago(EJB.parseCSV(await f.text()))));
$("upd").addEventListener("click", () => busy("Downloading the full list from Scimago. This can take a minute.", async () => { const n = await EJBSync.update(); return `Loaded ${num(n, 0)} journals. Reload any open Scholar tab to see them.`; }));
$("now").addEventListener("click", () => busy("Checking Scimago", async () => { await EJBSync.check(); return ""; }));
$("af").addEventListener("change", e => take(e.target, "abdc", async f => EJB.parseABDC(/\.csv$/i.test(f.name) ? EJB.parseCSV(await f.text()) : await EJBXlsx.newestSheet(await f.arrayBuffer()))));
for (const id of ["fq", "ff", "fz", "fa"]) $(id).addEventListener("input", () => { shown = 100; draw(); });
for (const b of document.querySelectorAll("th button")) b.addEventListener("click", () => { sortKey = b.dataset.k; draw(); });
$("more").addEventListener("click", () => { shown += 200; draw(); });
load().catch(e => say(e.message, true));
