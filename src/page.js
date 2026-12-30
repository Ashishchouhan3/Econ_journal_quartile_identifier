"use strict";
const $ = id => document.getElementById(id), { el, num } = EJBBadge;
let ix = null, shown = 100, sortKey = "s";

function say(t, bad) { $("msg").textContent = t; $("msg").className = bad ? "bad" : ""; }
async function load() {
  const s = await browser.storage.local.get(["abdc", "abdcTry", "check", "changes"]), sc = await EJBData.scimago();
  const c = s.check, late = EJBSync.overdue(sc && sc.year);
  $("sst").textContent = sc ? `${num(sc.rows.length, 0)} journals, ${sc.year} data` : "Not loaded";
  $("chk").className = EJBSync.needsLook(c) || late ? "warn" : "";
  $("chk").textContent = EJBSync.describe(c) || (late ? `The ${sc.year + 1} ranking should be out. It arrives with the next version of this extension, or click Check on Scimago to get it now.` : "");
  const t = s.abdcTry;
  $("ast").textContent = s.abdc ? `${num(s.abdc.rows.length, 0)} journals${s.abdc.year ? ", " + s.abdc.year + " list" : ""}` : t && t.error ? `Could not be fetched. ${t.error} You can add the file by hand below.` : "Fetching from abdc.edu.au";
  $("abd").hidden = !!s.abdc || !(t && t.error);
  const ch = s.changes, d = $("chg");
  d.hidden = !ch;
  if (ch) {
    d.querySelector("summary").textContent = `${ch.list.length} ${ch.list.length === 1 ? "journal" : "journals"} changed quartile in Economics and Econometrics from ${ch.from} to ${ch.to}`;
    d.querySelector("ul").replaceChildren(...ch.list.map(x => el("li", "", `${x.t}, ${x.a} to ${x.b}`)));
  }
  $("browse").hidden = !sc && !s.abdc;
  if ($("browse").hidden) return;
  ix = EJB.buildIndex(sc, s.abdc);
  const names = [...new Set(ix.journals.flatMap(j => j.ca.map(c => c[0])))].sort(), keep = $("ff").value;
  $("ff").replaceChildren(new Option("All fields", ""), ...names.map(n => new Option(n, n)));
  $("ff").value = names.includes(keep) ? keep : names.includes(EJB.ECON) ? EJB.ECON : "";
  draw();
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
async function take(input, key, parse) {
  const file = input.files[0];
  if (!file) return;
  say("Reading " + file.name);
  try { const d = await parse(file); if (key === "scimago") await EJBSync.store(d); else await browser.storage.local.set({ [key]: d }); await load(); say(`Loaded ${num(d.rows.length, 0)} journals. Reload any open Scholar tab to see them.`); }
  catch (e) { say(e.message, true); }
  input.value = "";
}
$("sf").addEventListener("change", e => take(e.target, "scimago", async f => EJB.parseScimago(EJB.parseCSV(await f.text()))));
$("now").addEventListener("click", () => browser.tabs.create({ url: EJBSync.SITE + "?category=2002#econ-badge-check" }));
$("abd").addEventListener("click", async () => { $("abd").disabled = true; await browser.runtime.sendMessage({ type: "abdc" }); $("abd").disabled = false; });
async function names() {
  const on = await EJBCrossref.allowed();
  $("nst").textContent = on ? "On" : "Off. Shortened names show a ? with the possible journals.";
  $("nam").textContent = on ? "Turn off" : "Turn on";
}
$("nam").addEventListener("click", async () => { await browser.storage.local.set({ exactOff: await EJBCrossref.allowed() }); names(); });
names();
/* The background or another tab may have loaded a new list. */
browser.storage.onChanged.addListener(c => { if (c.scimago || c.abdc || c.abdcTry || c.check) load().catch(e => say(e.message, true)); });
$("af").addEventListener("change", e => take(e.target, "abdc", async f => EJB.parseABDC(/\.csv$/i.test(f.name) ? EJB.parseCSV(await f.text()) : await EJBXlsx.newestSheet(await f.arrayBuffer()))));
for (const id of ["fq", "ff", "fz", "fa"]) $(id).addEventListener("input", () => { shown = 100; draw(); });
for (const b of document.querySelectorAll("th button")) b.addEventListener("click", () => { sortKey = b.dataset.k; draw(); });
$("more").addEventListener("click", () => { shown += 200; draw(); });
load().catch(e => say(e.message, true));
