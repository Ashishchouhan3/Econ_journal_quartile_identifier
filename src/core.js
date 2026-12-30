/* Parsing and matching. No browser calls in here, so it can be tested on its own. */
(function (root) {
  "use strict";
  const ECON = "Economics and Econometrics";
  const ECON_MISC = "Economics, Econometrics and Finance (miscellaneous)";
  const FINANCE = "Finance";

  function norm(s) {
    return String(s || "")
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/['\u2019]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim()
      .replace(/^the /, "");
  }
  const issns = s => (String(s || "").toUpperCase().replace(/-/g, "").match(/\b\d{7}[\dX]\b/g) || []);

  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, "");
    const first = text.slice(0, text.search(/\r?\n|$/));
    const sep = [";", "\t", ","].sort((a, b) => first.split(b).length - first.split(a).length)[0];
    const rows = [];
    let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"' && cell === "") q = true;
      else if (c === sep) { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
    return rows;
  }

  /* Scimago writes decimals with a comma (23,489 means 23.489). */
  function dec(s) {
    s = String(s || "").trim();
    if (!s) return null;
    s = s.includes(".") ? s.replace(/,/g, "") : s.replace(",", ".");
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  function int(s) {
    s = String(s == null ? "" : s).replace(/[^\d]/g, "");
    return s ? Number(s) : null;
  }

  /* Category names can hold commas but not semicolons, and end in "(Q1)" when ranked. */
  function parseCategories(s) {
    return String(s || "").split(";").map(x => x.trim()).filter(Boolean).map(x => {
      const m = x.match(/^(.*?)\s*\((Q[1-4])\)$/);
      return m ? [m[1], m[2]] : [x, ""];
    });
  }

  function parseScimago(rows) {
    const h = rows[0].map(x => x.trim().toLowerCase());
    const col = (...names) => h.findIndex(x => names.some(n => x === n || (n.endsWith("*") && x.startsWith(n.slice(0, -1)))));
    const c = {
      id: col("sourceid"), t: col("title"), ty: col("type"), is: col("issn"), s: col("sjr"),
      h: col("h index"), cd: col("citations / doc. (2years)*", "cites / doc. (2years)*"),
      p: col("publisher"), co: col("country"), oa: col("open access"), ca: col("categories")
    };
    const yearCols = h.map((x, i) => [i, (x.match(/^total docs\. \((\d{4})\)$/) || [])[1]]).filter(x => x[1]);
    if (c.t < 0 || c.s < 0 || c.ca < 0)
      throw new Error("This does not look like the Scimago file. It should have Title, SJR and Categories columns.");
    const year = yearCols.length ? Number(yearCols[0][1]) : null;
    const g = (r, i) => (i < 0 ? "" : (r[i] || "").trim());
    const out = [];
    for (const r of rows.slice(1)) {
      if (!g(r, c.t)) continue;
      out.push({
        id: g(r, c.id), t: g(r, c.t), ty: g(r, c.ty), is: issns(g(r, c.is)), s: dec(g(r, c.s)),
        h: int(g(r, c.h)), cd: dec(g(r, c.cd)), n: yearCols.length ? int(g(r, yearCols[0][0])) : null,
        p: g(r, c.p), co: g(r, c.co), oa: /^yes$/i.test(g(r, c.oa)), ca: parseCategories(g(r, c.ca))
      });
    }
    if (!out.length) throw new Error("The Scimago file has no journals in it.");
    return { year, rows: out };
  }

  function parseABDC(rows) {
    const hi = rows.slice(0, 40).findIndex(r => r.some(x => /^journal title$/i.test(String(x || "").trim())));
    if (hi < 0) throw new Error("This does not look like the ABDC list. No Journal Title column was found.");
    const h = Array.from(rows[hi], x => String(x || "").trim().toLowerCase());
    const t = h.indexOf("journal title"), p = h.indexOf("publisher"), f = h.findIndex(x => /^for\b/.test(x));
    const is = h.map((x, i) => (x.startsWith("issn") ? i : -1)).filter(i => i >= 0);
    const ra = h.findIndex(x => /\brating\b/.test(x));
    if (ra < 0) throw new Error("No rating column was found in the ABDC list.");
    const out = [];
    for (const r of rows.slice(hi + 1)) {
      const title = String(r[t] || "").trim(), rating = String(r[ra] || "").trim().toUpperCase();
      if (!title || !/^(A\*|A|B|C)$/.test(rating)) continue;
      out.push({ t: title, r: rating, f: f < 0 ? "" : String(r[f] || "").trim(), p: p < 0 ? "" : String(r[p] || "").trim(), is: issns(is.map(i => r[i]).join(" ")) });
    }
    if (!out.length) throw new Error("No rated journals were found in the ABDC list.");
    return { year: int((h[ra].match(/\d{4}/) || [])[0]), rows: out };
  }

  /* Which quartile goes on the badge. */
  function headline(j) {
    const get = n => j.ca.find(c => c[0] === n);
    const main = get(ECON), misc = get(ECON_MISC), fin = get(FINANCE);
    if (main) return { label: "Econ", q: main[1], field: ECON, kind: "econ" };
    if (misc) return { label: "Econ misc", q: misc[1], field: ECON_MISC, kind: "misc" };
    if (fin) return { label: "Finance", q: fin[1], field: FINANCE, kind: "finance" };
    const best = [...j.ca].sort((a, b) => (a[1] || "Q9").localeCompare(b[1] || "Q9"))[0];
    return { label: "Not in Econ", q: best ? best[1] : "", field: best ? best[0] : "", kind: "other" };
  }

  function buildIndex(scimago, abdc) {
    const journals = ((scimago && scimago.rows) || []).map(r => ({ ...r }));
    const byIssn = new Map(), byName = new Map();
    const add = (k, j) => { if (!k) return; const a = byName.get(k); if (!a) byName.set(k, [j]); else if (!a.includes(j)) a.push(j); };
    const bare = t => t.replace(/\s*\([^)]*\)\s*$/, "");
    const register = j => { add(norm(j.t), j); add(norm(bare(j.t)), j); };
    for (const j of journals) { for (const i of j.is) byIssn.set(i, j); register(j); }
    for (const a of (abdc && abdc.rows) || []) {
      let j = a.is.map(i => byIssn.get(i)).find(Boolean);
      if (!j) { const n = byName.get(norm(a.t)) || []; if (n.length === 1) j = n[0]; }
      if (j) { if (!j.ab) { j.ab = a.r; j.fo = a.f; if (norm(a.t) !== norm(j.t)) add(norm(a.t), j); } }
      else {
        j = { id: "", t: a.t, ty: "", is: a.is, s: null, h: null, cd: null, n: null, p: a.p, co: "", oa: false, ca: [], ab: a.r, fo: a.f, only: true };
        journals.push(j); register(j);
      }
    }
    /* Position by SJR inside every field. */
    const fields = new Map();
    for (const j of journals) { j.pos = {}; if (j.s != null) for (const [f] of j.ca) { if (!fields.has(f)) fields.set(f, []); fields.get(f).push(j); } }
    for (const [f, a] of fields) { a.sort((x, y) => y.s - x.s); a.forEach((j, i) => { j.pos[f] = [i && a[i - 1].s === j.s ? a[i - 1].pos[f][0] : i + 1, a.length]; }); }
    journals.forEach((j, i) => { j.k = i; });
    return { journals, byName, names: [...byName.keys()].sort(), hasAbdc: !!(abdc && abdc.rows.length), year: scimago && scimago.year, abdcYear: abdc && abdc.year };
  }

  const rankFirst = (a, b) => {
    const w = { econ: 0, misc: 1, finance: 2, other: 3 };
    return w[headline(a).kind] - w[headline(b).kind] || (b.s || 0) - (a.s || 0);
  };

  /* Pulls the journal name out of a Google Scholar line. */
  function venueFromResult(line) {
    const parts = String(line).replace(/\u00a0/g, " ").split(/\s+[-\u2013]\s+/);
    if (parts.length < 2) return null;
    /* authors - journal, year - site. Journal names may hold " - " themselves. */
    let v = parts.length === 2 ? parts[1] : parts.slice(1, -1).join(" - ");
    v = v.replace(/,?\s*\b(1[89]|20)\d{2}\s*$/, "").replace(/,\s*$/, "").trim();
    if (!v || /^(1[89]|20)\d{2}$/.test(v)) return null;
    if (parts.length === 2 && /^[\w-]+(\.[\w-]+)+$/.test(v)) return null;
    return v;
  }
  function venueFromProfile(line) {
    const v = String(line).replace(/\u00a0/g, " ").replace(/,\s*(1[89]|20)\d{2}\s*$/, "")
      .replace(/\s+\d+[A-Za-z]?\s*(\([^)]*\))?\s*(,.*)?$/, "").replace(/\s+\([^)]*\d[^)]*\)\s*(,.*)?$/, "").trim();
    return v || null;
  }

  function lookup(index, venue) {
    const cut = /(\u2026|\.\.\.)/.test(venue);
    const start = /^\s*(\u2026|\.\.\.)/.test(venue), end = /(\u2026|\.\.\.)\s*$/.test(venue);
    const key = norm(venue.replace(/\u2026|\.\.\./g, " "));
    if (!key) return { status: "none" };
    if (!cut) {
      const hit = index.byName.get(key);
      if (!hit) return { status: "none" };
      return hit.length === 1 ? { status: "exact", hits: hit } : { status: "many", hits: [...hit].sort(rankFirst), total: hit.length };
    }
    const found = new Set();
    if (end && !start) {
      let lo = 0, hi = index.names.length;
      while (lo < hi) { const m = (lo + hi) >> 1; if (index.names[m] < key) lo = m + 1; else hi = m; }
      for (; lo < index.names.length && index.names[lo].startsWith(key); lo++)
        if (index.names[lo].length === key.length || index.names[lo][key.length] === " ") index.byName.get(index.names[lo]).forEach(j => found.add(j));
    } else {
      for (const n of index.names) {
        const p = (" " + n + " ").indexOf(" " + key + " ");
        if (p >= 0 && (end || n.endsWith(key))) index.byName.get(n).forEach(j => found.add(j));
      }
    }
    if (!found.size) return { status: "none" };
    const hits = [...found].sort(rankFirst);
    return { status: hits.length === 1 ? "likely" : "many", hits, total: hits.length };
  }

  function search(index, q, limit = 12) {
    const key = norm(q), is = issns(q)[0];
    if (is) return index.journals.filter(j => j.is.includes(is));
    if (key.length < 2) return [];
    const words = key.split(" "), out = [];
    for (const j of index.journals) {
      const n = " " + norm(j.t);
      if (words.every(w => n.includes(" " + w))) out.push([n === " " + key ? 0 : n.startsWith(" " + key) ? 1 : 2, j]);
    }
    return out.sort((a, b) => a[0] - b[0] || rankFirst(a[1], b[1])).slice(0, limit).map(x => x[1]);
  }

  /* What the badge needs to draw itself. */
  function view(index, j) {
    return { t: j.t, id: j.id, s: j.s, h: j.h, cd: j.cd, n: j.n, p: j.p, co: j.co, oa: j.oa, ca: j.ca, pos: j.pos, ab: j.ab || "", fo: j.fo || "", only: !!j.only, head: headline(j), hasAbdc: index.hasAbdc, year: index.year, abdcYear: index.abdcYear };
  }

  const api = { ECON, ECON_MISC, FINANCE, norm, parseCSV, parseScimago, parseABDC, headline, buildIndex, lookup, search, view, venueFromResult, venueFromProfile };
  root.EJB = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
