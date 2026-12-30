/* Draws a badge and its + panel. Used on Scholar, in the popup and in the journal table. */
"use strict";
var EJBBadge = (() => {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const num = (x, d) => (x == null ? "\u2013" : x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }));

  function panel(j, note) {
    const p = el("div", "ejb-panel");
    p.append(el("div", "ejb-title", j.t));
    if (note) p.append(el("div", "ejb-note", note));
    if (j.ca.length) {
      const f = el("div", "ejb-fields");
      for (const [name, q] of j.ca) {
        const r = el("div", "ejb-field");
        r.append(el("span", "ejb-q ejb-" + (q || "none").toLowerCase(), q || "\u2013"), el("span", "", name));
        if (j.pos[name]) r.append(el("span", "ejb-dim", `${num(j.pos[name][0], 0)} of ${num(j.pos[name][1], 0)} by SJR`));
        f.append(r);
      }
      p.append(f);
    }
    const dl = el("dl", "ejb-dl");
    const add = (k, v) => { if (v) dl.append(el("dt", "", k), el("dd", "", v)); };
    if (!j.only) {
      add("SJR" + (j.year ? " " + j.year : ""), num(j.s, 3));
      add("H-index", num(j.h, 0));
      add("Citations per document (2 years)", num(j.cd, 2));
      add("Documents" + (j.year ? " in " + j.year : ""), num(j.n, 0));
    }
    if (j.hasAbdc) add("ABDC" + (j.abdcYear ? " " + j.abdcYear : ""), j.ab ? j.ab + (j.fo ? ` (field code ${j.fo})` : "") : "Not listed");
    add("ISSN", (j.is || []).map(i => i.slice(0, 4) + "-" + i.slice(4)).join(", "));
    add("Publisher", [j.p, j.co].filter(Boolean).join(", "));
    if (!j.only) add("Open access", j.oa ? "Yes" : "No");
    p.append(dl);
    if (/^\d+$/.test(j.id)) {
      const a = el("a", "ejb-link", "Open on Scimago");
      a.href = "https://www.scimagojr.com/journalsearch.php?q=" + j.id + "&tip=sid&clean=0";
      a.target = "_blank"; a.rel = "noopener noreferrer";
      p.append(a);
    }
    return p;
  }

  /* One tag each for the quartile, the SJR and the ABDC rating. */
  function pills(j, likely) {
    const h = j.head, out = [], add = (cls, text) => out.push(el("span", "ejb-pill " + cls, text));
    if (j.only) add("ejb-other", "Not in Scimago");
    else if (h.kind === "other") add("ejb-other", [h.label, [h.q, h.field].filter(Boolean).join(" ")].filter(Boolean).join(" \u00b7 "));
    else add("ejb-" + (h.q || "none").toLowerCase(), `${h.label} ${h.q || "unranked"}`);
    if (!j.only && h.field) out[0].title = h.field;
    if (likely) out[0].classList.add("ejb-likely");
    if (!j.only && j.s != null) add("ejb-sjr", "SJR " + num(j.s, 2));
    if (j.ab) add("ejb-abdc-" + (j.ab === "A*" ? "star" : j.ab.toLowerCase()), "ABDC " + j.ab);
    return out;
  }

  function badge(j, o = {}) {
    const w = el("div", "ejb");
    const b = el("button", "ejb-plus", "+");
    b.type = "button"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-label", "More metrics for " + j.t);
    let p = null;
    b.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      if (p) { p.remove(); p = null; } else { p = panel(j, o.note); w.append(p); }
      b.textContent = p ? "\u2212" : "+"; b.setAttribute("aria-expanded", String(!!p));
    });
    w.append(...pills(j, o.likely), b);
    return w;
  }

  function waiting() { const w = el("div", "ejb"); w.append(el("span", "ejb-pill ejb-missing", "Finding the full journal name\u2026")); return w; }

  function fromLookup(r) {
    if (r.status === "none") { const w = el("div", "ejb"); w.append(el("span", "ejb-pill ejb-missing", r.full ? "Not listed \u00b7 " + r.full : "Not listed")); w.title = `"${r.venue}" is not in your Scimago or ABDC file`; return w; }
    if (r.status === "exact") return badge(r.hits[0], { note: r.note });
    if (r.status === "likely") return badge(r.hits[0], { likely: true, note: `Scholar shows the name as "${r.venue}". ${r.fits === 1 ? "This is the only one that also fits the publisher." : "This is the only listed journal that fits."}` });
    const w = el("div", "ejb"), b = el("button", "ejb-plus", "+");
    b.type = "button"; b.setAttribute("aria-expanded", "false"); b.setAttribute("aria-label", "Show possible journals");
    let list = null;
    b.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      if (list) { list.remove(); list = null; }
      else {
        list = el("div", "ejb-panel");
        list.append(el("div", "ejb-note", `Scholar shows only "${r.venue}". ${r.why ? r.why + " " : ""}These are possible journals, your subject first.`));
        for (const j of r.hits) { const d = el("div", "ejb-cand"); d.append(el("div", "ejb-title", j.t), badge(j)); list.append(d); }
        if (r.total > r.hits.length) list.append(el("div", "ejb-dim", `${r.total - r.hits.length} more`));
        w.append(list);
      }
      b.textContent = list ? "\u2212" : "+"; b.setAttribute("aria-expanded", String(!!list));
    });
    w.append(el("span", "ejb-pill ejb-missing", `? ${r.total} journals fit this name`), b);
    return w;
  }
  return { badge, fromLookup, waiting, el, num };
})();
