"use strict";
const $ = id => document.getElementById(id), { el, num } = EJBBadge;
let ix = null, shownSubject = null, shown = 100, sortKey = "s";

function say(t, bad) { $("msg").textContent = t; $("msg").className = bad ? "bad" : ""; }
async function load() {
  const s = await browser.storage.local.get(["abdcTry", "check", "changes", "subject"]), sc = await EJBData.scimago(), subject = await EJBData.subject(), abdc = await EJBData.abdc();
  const c = s.check, late = EJBSync.overdue(sc && sc.year);
  $("sst").textContent = sc ? `${num(sc.rows.length, 0)} journals, ${sc.year} data` : "Not loaded";
  $("chk").className = EJBSync.needsLook(c) || late ? "warn" : "";
  $("chk").textContent = EJBSync.describe(c) || (late ? `The ${sc.year + 1} ranking should be out. It arrives with the next version of this extension, or click Check on Scimago to get it now.` : "");
  const t = s.abdcTry;
  $("ast").textContent = abdc ? `${num(abdc.rows.length, 0)} journals${abdc.year ? ", " + abdc.year + " list" : ""}` : t && t.error ? `Could not be fetched. ${t.error} You can add the file by hand below.` : "Fetching from abdc.edu.au";
  $("abd").hidden = !!abdc || !(t && t.error);
  const ch = s.changes, d = $("chg");
  d.hidden = !ch;
  if (ch) {
    d.querySelector("summary").textContent = `${ch.list.length} ${ch.list.length === 1 ? "journal" : "journals"} changed quartile in ${ch.subject || "their best field"} from ${ch.from} to ${ch.to}`;
    d.querySelector("ul").replaceChildren(...ch.list.map(x => el("li", "", `${x.t}, ${x.a} to ${x.b}`)));
  }
  $("browse").hidden = !sc && !abdc;
  if ($("browse").hidden) return;
  ix = EJB.buildIndex(sc, abdc, subject);
  const names = [...new Set(ix.journals.flatMap(j => j.ca.map(c => c[0])))].sort(), keep = $("ff").value;
  $("ff").replaceChildren(new Option("All fields", ""), ...names.map(n => new Option(n, n)));
  $("ff").value = names.includes(keep) && keep !== shownSubject ? keep : names.includes(subject) ? subject : "";
  shownSubject = subject;
  $("sub").replaceChildren(new Option("Any subject (best quartile)", ""), ...names.map(n => new Option(n, n)));
  $("subh").textContent = s.subject === undefined ? "Choose your subject" : "Your subject";
  for (const e of document.querySelectorAll(".abdc")) e.hidden = !EJB.usesAbdc(subject);
  if (!EJB.usesAbdc(subject)) $("fa").value = "";
  $("sub").value = subject;
  example(subject);
  draw();
}
/* The best journal in the subject, as it will look on Scholar. */
function example(subject) {
  const list = ix.journals.filter(j => !j.only && (!subject || j.ca.some(c => c[0] === subject))), best = list.sort((a, b) => (b.s || 0) - (a.s || 0))[0];
  $("exa").replaceChildren();
  if (best) $("exa").append(`${num(list.length, 0)} journals. For example, ${best.t}`, EJBBadge.badge(EJB.view(ix, best)));
}
$("sub").addEventListener("change", async e => { await browser.storage.local.set({ subject: e.target.value }); say("Saved. Reload any open Scholar tab to see it."); });
function draw() {
  const f = $("ff").value, z = $("fz").value, a = $("fa").value, words = EJB.norm($("fq").value).split(" ").filter(Boolean);
  const quart = j => (f ? j.ca.find(c => c[0] === f) || [] : [0, EJB.headline(j, ix.subject).q])[1] || "";
  const rows = ix.journals.filter(j => (!f || j.ca.some(c => c[0] === f)) && (!z || quart(j) === z) && (!a || j.ab === a) && (!words.length || words.every(w => (" " + EJB.norm(j.t)).includes(" " + w))))
    .sort((x, y) => (y[sortKey] ?? -1) - (x[sortKey] ?? -1));
  $("count").textContent = `${num(rows.length, 0)} journals`;
  $("tb").replaceChildren(...rows.slice(0, shown).map((j, i) => {
    const tr = el("tr"), t = el("td"), q = quart(j), qd = el("td");
    t.append(el("div", "ejb-title", j.t), EJBBadge.badge(EJB.view(ix, j)));
    qd.append(el("span", "ejb-pill ejb-" + (q || "none").toLowerCase(), q || "\u2013"));
    tr.append(el("td", "n", i + 1), t, qd, el("td", "n", num(j.s, 3)), ...(EJB.usesAbdc(ix.subject) ? [el("td", "", j.ab || "\u2013")] : []), el("td", "n", num(j.h, 0)), el("td", "n", num(j.cd, 2)), el("td", "", j.p));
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
$("now").addEventListener("click", () => browser.tabs.create({ url: EJBSync.SITE + "#econ-badge-check" }));
$("abd").addEventListener("click", async () => { $("abd").disabled = true; await browser.runtime.sendMessage({ type: "abdc" }); $("abd").disabled = false; });
async function names() {
  const on = await EJBCrossref.allowed();
  $("nst").textContent = on ? "On" : "Off. Shortened names show a ? with the possible journals.";
  $("nam").textContent = on ? "Turn off" : "Turn on";
}
$("nam").addEventListener("click", async () => { await browser.storage.local.set({ exactOff: await EJBCrossref.allowed() }); names(); });
names();
/* The background or another tab may have loaded a new list. */
browser.storage.onChanged.addListener(c => { if (c.scimago || c.abdc || c.abdcTry || c.check || c.subject) load().catch(e => say(e.message, true)); });
$("af").addEventListener("change", e => take(e.target, "abdc", async f => EJB.parseABDC(/\.csv$/i.test(f.name) ? EJB.parseCSV(await f.text()) : await EJBXlsx.newestSheet(await f.arrayBuffer()))));
for (const id of ["fq", "ff", "fz", "fa"]) $(id).addEventListener("input", () => { shown = 100; draw(); });
for (const b of document.querySelectorAll("th button")) b.addEventListener("click", () => { sortKey = b.dataset.k; draw(); });
$("more").addEventListener("click", () => { shown += 200; draw(); });
load().catch(e => say(e.message, true));
