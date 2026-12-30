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

  /* Compact form of the list, so it can ship inside the extension. */
  function pack(d, at) {
    const dict = () => { const m = new Map(); return { of: x => { if (!m.has(x)) m.set(x, m.size); return m.get(x); }, all: () => [...m.keys()] }; };
    const C = dict(), P = dict(), N = dict();
    const rows = d.rows.map(j => [j.id, j.t, j.is.join(" "), j.s, j.h, j.cd, j.n, P.of(j.p), N.of(j.co), j.oa ? 1 : 0, j.ca.flatMap(([c, q]) => [C.of(c), q ? Number(q[1]) : 0])]);
    return { year: d.year, at, cats: C.all(), pubs: P.all(), countries: N.all(), rows };
  }
  function unpack(d) {
    return { year: d.year, at: d.at, rows: d.rows.map(r => {
      const ca = [];
      for (let i = 0; i < r[10].length; i += 2) ca.push([d.cats[r[10][i]], r[10][i + 1] ? "Q" + r[10][i + 1] : ""]);
      return { id: r[0], t: r[1], is: r[2] ? r[2].split(" ") : [], s: r[3], h: r[4], cd: r[5], n: r[6], p: d.pubs[r[7]], co: d.countries[r[8]], oa: !!r[9], ca };
    }) };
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
  /* With no subject chosen (""), the best quartile in any field is shown, with the name of that field. */
  function headline(j, subject = "") {
    const get = n => j.ca.find(c => c[0] === n), main = get(subject);
    if (main) return { label: shortName(subject), q: main[1], field: subject, kind: "main" };
    const misc = subject === ECON && get(ECON_MISC), fin = subject === ECON && get(FINANCE);
    if (misc) return { label: "Econ misc", q: misc[1], field: ECON_MISC, kind: "misc" };
    if (fin) return { label: "Finance", q: fin[1], field: FINANCE, kind: "finance" };
    const best = [...j.ca].sort((a, b) => (a[1] || "Q9").localeCompare(b[1] || "Q9"))[0], field = best ? best[0] : "", q = best ? best[1] : "";
    return subject || !best ? { label: "Other field", q, field, kind: "other" } : { label: shortName(field), q, field, kind: "main" };
  }
  /* The ABDC list covers economics, finance and business, so it is used only with these subjects. */
  const ABDC_SUBJECTS = new Set([ECON, ECON_MISC, FINANCE, "Accounting", "Business and International Management", "Business, Management and Accounting (miscellaneous)", "Industrial Relations", "Management Information Systems",
    "Management of Technology and Innovation", "Marketing", "Organizational Behavior and Human Resource Management", "Strategy and Management", "Tourism, Leisure and Hospitality Management"]);
  const usesAbdc = subject => ABDC_SUBJECTS.has(subject);
  /* Long subject names are cut at a word to keep the tag small. The full name shows on hover. */
  function shortName(n) {
    if (n === ECON) return "Econ";
    n = n.replace(/ \(miscellaneous\)$/, " misc");
    return n.length <= 36 ? n : n.slice(0, 35).replace(/[\s,]+\S*$/, "").replace(/ (and|of|in)$/, "") + "\u2026";
  }

  function buildIndex(scimago, abdc, subject = "") {
    const journals = ((scimago && scimago.rows) || []).map(r => ({ ...r }));
    const byIssn = new Map(), byName = new Map();
    const add = (k, j) => { if (!k) return; const a = byName.get(k); if (!a) byName.set(k, [j]); else if (!a.includes(j)) a.push(j); };
    const bare = t => t.replace(/\s*\([^)]*\)\s*$/, "");
    const register = j => { add(norm(j.t), j); add(norm(bare(j.t)), j); };
    for (const j of journals) { for (const i of j.is) byIssn.set(i, j); register(j); }
    for (const a of (abdc && abdc.rows) || []) {
      let j = a.is.map(i => byIssn.get(i)).find(Boolean);
      if (!j) { const n = byName.get(norm(a.t)) || []; if (n.length === 1) j = n[0]; }
      if (!j) { const h = withoutSubtitle({ byName }, a.t); if (h.status === "exact") j = h.hits[0]; }
      if (j) {
        if (!j.ab) { j.ab = a.r; j.fo = a.f; if (norm(a.t) !== norm(j.t)) add(norm(a.t), j); }
        j.is = [...new Set([...j.is, ...a.is])];
      }
      else {
        j = { id: "", t: a.t, ty: "", is: a.is, s: null, h: null, cd: null, n: null, p: a.p, co: "", oa: false, ca: [], ab: a.r, fo: a.f, only: true };
        journals.push(j); register(j);
      }
      for (const i of a.is) if (!byIssn.has(i)) byIssn.set(i, j);
    }
    /* Journals by the first letters of their words, for "Am J Agric Econ" and "AJAE". */
    const byInitials = new Map();
    for (const j of journals) {
      j.w = words(norm(bare(j.t)));
      if (j.w.length < 2) continue;
      const k = j.w.map(w => w[0]).join("");
      if (byInitials.has(k)) byInitials.get(k).push(j); else byInitials.set(k, [j]);
    }
    /* Position by SJR inside every field. */
    const fields = new Map();
    for (const j of journals) { j.pos = {}; if (j.s != null) for (const [f] of j.ca) { if (!fields.has(f)) fields.set(f, []); fields.get(f).push(j); } }
    for (const [f, a] of fields) { a.sort((x, y) => y.s - x.s); a.forEach((j, i) => { j.pos[f] = [i && a[i - 1].s === j.s ? a[i - 1].pos[f][0] : i + 1, a.length]; }); }
    journals.forEach((j, i) => { j.k = i; });
    return { subject, journals, byName, byInitials, byIssn, names: [...byName.keys()].sort(), hasAbdc: !!(abdc && abdc.rows.length), year: scimago && scimago.year, abdcYear: abdc && abdc.year };
  }

  const rankFirst = index => (a, b) => {
    const w = { main: 0, misc: 1, finance: 2, other: 3 };
    return w[headline(a, index.subject).kind] - w[headline(b, index.subject).kind] || (b.s || 0) - (a.s || 0);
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

  const SMALL = new Set(["of", "the", "and", "in", "for", "on", "de", "des", "der", "la", "to", "a"]);
  function words(key) { return key.split(" ").filter(w => w && !SMALL.has(w)); }
  /* Every word must be the full word or a clear shortening of it, so that lookalike names are not matched. */
  function abbreviated(index, key) {
    const w = words(key);
    if (w.length < 2) return [];
    return (index.byInitials.get(w.map(x => x[0]).join("")) || []).filter(j => {
      let short = false;
      const ok = w.every((x, i) => {
        const full = j.w[i];
        if (x === full) return true;
        if (!full.startsWith(x) || full.length - x.length < 2) return false;
        if (x.length <= 5) short = true;
        return true;
      });
      return ok && short;
    });
  }

  /* "Econometrica: Journal of the Econometric Society" is Econometrica. Bilingual names split at the slash. */
  function withoutSubtitle(index, venue) {
    const m = venue.match(/^([^:\/\u2026]+?)\s*(?::|\/|\s[-\u2013]\s)\s*(.*)$/);
    const hit = m && index.byName.get(norm(m[1]));
    if (!hit) return { status: "none" };
    if (hit.length > 1) return { status: "many", hits: [...hit].sort(rankFirst(index)), total: hit.length };
    const plain = /^(journal|revue|zeitschrift|rivista|revista|cahiers|a|an|the|international|official)\b/.test(String(m[2]).toLowerCase());
    return { status: plain ? "exact" : "likely", hits: hit, total: 1 };
  }

  function lookup(index, venue) {
    const cut = /(\u2026|\.\.\.)/.test(venue);
    const start = /^\s*(\u2026|\.\.\.)/.test(venue), end = /(\u2026|\.\.\.)\s*$/.test(venue);
    const key = norm(venue.replace(/\u2026|\.\.\./g, " "));
    if (!key) return { status: "none" };
    if (!cut) {
      const hit = index.byName.get(key);
      if (!hit) {
        const a = abbreviated(index, key).sort(rankFirst(index));
        return a.length ? { status: a.length === 1 ? "likely" : "many", hits: a, total: a.length } : withoutSubtitle(index, venue);
      }
      return hit.length === 1 ? { status: "exact", hits: hit } : { status: "many", hits: [...hit].sort(rankFirst(index)), total: hit.length };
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
    if (!found.size) return withoutSubtitle(index, venue);
    const hits = [...found].sort(rankFirst(index));
    return { status: hits.length === 1 ? "likely" : "many", hits, total: hits.length };
  }

  /* Many paper links hold the DOI, and ScienceDirect links hold the ISSN. */
  function doiFromUrl(url) {
    let u = String(url || "");
    try { u = decodeURIComponent(u); } catch (e) { /* keep it as it is */ }
    const js = u.match(/^https?:\/\/(?:www\.)?jstor\.org\/stable\/(?:pdf\/)?(\d+)(?:\.pdf)?(?:[?#]|$)/);
    if (js) return "10.2307/" + js[1];
    const m = u.match(/\b10\.\d{4,9}\/[^\s?#&,]+/);
    return m ? m[0].replace(/\/(full|abstract|pdf|epdf|html|meta|summary)(\/.*)?$/i, "").replace(/(\.(pdf|html?))+$/i, "").replace(/[.\/]+$/, "").toLowerCase() : null;
  }
  /* Publishers put the ISSN in the DOI or link: Elsevier S0304387817300676, Taylor & Francis 00220388.2020, Sage 0022002717,
     Cambridge S1355770X17, older Wiley j.1467-8276 and older Elsevier 0304-3878(95). */
  function issnsFromUrl(url) {
    const u = String(url || ""), out = (u.match(/\b\d{4}-\d{3}[\dxX]\b/g) || []).map(x => x.replace("-", ""));
    const m = u.match(/\/pii\/S?(\d{7}[\dX])/i) || u.match(/10\.(?:1080|1177)(?:\/|%2F)(\d{7}[\dX])/i) || u.match(/10\.1017(?:\/|%2F)S(\d{7}[\dX])/i);
    if (m) out.push(m[1]);
    return out.map(x => x.toUpperCase());
  }
  /* The part of a DOI or link that names the journal, such as 10.1257/aer or 10.1007/s10640. */
  function codeFromUrl(url) {
    const o = String(url || "").match(/academic\.oup\.com\/([a-z]+)\//);
    if (o) return "10.1093/" + o[1];
    return codeFromDoi(doiFromUrl(url));
  }
  function codeFromDoi(doi) {
    const m = String(doi || "").toLowerCase().match(/^(10\.\d{4,9})\/(s\d{4,5}(?=-)|j\.[a-z]{3,}(?=\.)|[a-z]{2,}(?=[._/-]?\d|[._/-][a-z]_|\/))/);
    return m ? m[1] + "/" + m[2] : null;
  }
  /* A start, with codes common in economics. More are learned as papers are confirmed. */
  const CODES = Object.entries({
    "10.1257": { aer: "American Economic Review", app: "American Economic Journal: Applied Economics", pol: "American Economic Journal: Economic Policy", mac: "American Economic Journal: Macroeconomics", mic: "American Economic Journal: Microeconomics", jep: "Journal of Economic Perspectives", jel: "Journal of Economic Literature" },
    "10.1093": { qje: "Quarterly Journal of Economics", restud: "Review of Economic Studies", ej: "Economic Journal", ajae: "American Journal of Agricultural Economics", erae: "European Review of Agricultural Economics", wber: "World Bank Economic Review", wbro: "World Bank Research Observer", jeea: "Journal of the European Economic Association", rfs: "Review of Financial Studies" },
    "10.1016": { "j.jdeveco": "Journal of Development Economics", "j.foodpol": "Food Policy", "j.worlddev": "World Development", "j.jeem": "Journal of Environmental Economics and Management", "j.ecolecon": "Ecological Economics", "j.jpubeco": "Journal of Public Economics", "j.econlet": "Economics Letters", "j.jebo": "Journal of Economic Behavior and Organization", "j.jeconom": "Journal of Econometrics", "j.jhealeco": "Journal of Health Economics", "j.eneco": "Energy Economics", "j.landusepol": "Land Use Policy", "j.agsy": "Agricultural Systems", "j.gloenvcha": "Global Environmental Change" },
    "10.1111": { ajae: "American Journal of Agricultural Economics", agec: "Agricultural Economics (United Kingdom)", "1477-9552": "Journal of Agricultural Economics" },
    "10.1007": { s10640: "Environmental and Resource Economics", s10584: "Climatic Change", s12571: "Food Security", s00148: "Journal of Population Economics" },
    "10.1162": { qjec: "Quarterly Journal of Economics", rest: "Review of Economics and Statistics" },
    "10.1073": { pnas: "Proceedings of the National Academy of Sciences of the United States of America" },
    "10.3982": { ecta: "Econometrica" }
  }).flatMap(([p, o]) => Object.entries(o).map(([k, t]) => [p + "/" + k, t]));

  /* Names the journal from the link alone. The visible part of the name still has to agree. */
  function withUrl(index, r, url, venue, learned) {
    if (r.status === "exact") return r;
    const is = issnsFromUrl(url), code = codeFromUrl(url), title = code && ((learned && learned.get(code)) || (index.codes || (index.codes = new Map(CODES))).get(code));
    const byId = [...is.map(i => index.byIssn.get(i)), ...(title ? index.byName.get(norm(title)) || [] : [])].filter(Boolean);
    const j = r.hits ? byId.find(x => r.hits.includes(x)) : byId.find(x => { const w = new Set(words(norm(x.t))); return words(norm(venue)).some(y => w.has(y)); });
    return j ? { status: "exact", hits: [j], total: 1, by: "link" } : r;
  }

  /* Scholar names the site, and Scimago the publisher. Enough to put the likelier journals first, not to decide. */
  const SITES = [[/elsevier|sciencedirect/, /elsevier|academic press/], [/wiley/, /wiley|blackwell/], [/springer|nature\.com/, /springer|nature|kluwer|palgrave/], [/taylor|tandf/, /taylor|routledge|francis/],
    [/oup\.com|oxford/, /oxford/], [/cambridge/, /cambridge/], [/sage/, /sage/], [/emerald/, /emerald/], [/aeaweb/, /american economic association/], [/uchicago/, /chicago/], [/pnas/, /national academy/],
    [/mdpi/, /mdpi|multidisciplinary digital/], [/mit\.edu|mitpress/, /mit press/], [/annualreviews/, /annual reviews/], [/science\.org/, /american association for the advancement/], [/frontiersin/, /frontiers/]];
  function byPublisher(r, line) {
    if (r.status !== "many") return r;
    const site = String(line).toLowerCase().split(/\s+[-\u2013]\s+/).pop(), s = SITES.find(x => x[0].test(site));
    const fits = s ? r.hits.filter(j => s[1].test(String(j.p).toLowerCase())) : [];
    return fits.length ? { ...r, hits: [...fits, ...r.hits.filter(j => !fits.includes(j))], fits: fits.length } : r;
  }

  /* Same title, allowing for small spelling differences and a missing subtitle. */
  function sameTitle(a, b) {
    if (a === b || (a.length >= 12 && b.startsWith(a + " ")) || (b.length >= 12 && a.startsWith(b + " "))) return true;
    const x = a.split(" "), y = b.split(" ");
    if (Math.min(x.length, y.length) < 5) return false;
    const left = [...y], near = (p, q) => p === q || (Math.min(p.length, q.length) >= 4 && Math.abs(p.length - q.length) <= 2 && (p.startsWith(q) || q.startsWith(p)));
    const same = x.filter(p => { const k = left.findIndex(q => near(p, q)); if (k < 0) return false; left.splice(k, 1); return true; }).length;
    return same / Math.max(x.length, y.length) >= 0.9;
  }

  /* Picks the journal from Crossref's answer. The title, the year and the visible part of the name must all agree.
     With a DOI (sure) the paper is already known, so only the name has to. */
  function fromWorks(index, q, items) {
    const t = norm(String(q.title).replace(/\u2026|\.\.\./g, " "));
    if (!q.sure && t.length < 12) return null;
    /* A name that matches nothing (wide) can still be a listed journal under another spelling. The ISSN decides,
       and most words of the name must agree, so that a working paper is not given its later journal. */
    const hits = lookup(index, q.venue).hits || [], found = new Map(), wide = !hits.length, mine = words(norm(q.venue));
    const alike = names => { const w = new Set(names.flatMap(n => words(norm(n)))); return mine.length > 0 && mine.filter(x => w.has(x)).length / mine.length >= 0.6; };
    const plain = s => String(s || "").replace(/&amp;/g, "&");
    const cut = q.venue.split(/\u2026|\.\.\./).map(norm).filter(Boolean);
    for (const w of items || []) {
      const wt = norm(plain((w.title || [])[0]).replace(/<[^>]*>/g, ""));
      if (!q.sure && !(wt && sameTitle(wt, t))) continue;
      const y = ((w.issued || {})["date-parts"] || [[]])[0][0];
      if (!q.sure && q.year && y && Math.abs(y - q.year) > 2) continue;
      const names = (w["container-title"] || []).map(plain), is = issns((w.ISSN || []).join(" "));
      if (wide) {
        const k = is.map(i => index.byIssn.get(i)).find(Boolean);
        if (k && alike([k.t, ...names])) found.set(k.t, { j: k, doi: w.DOI });
        continue;
      }
      const j = hits.find(h => h.is.some(i => is.includes(i))) || hits.find(h => names.some(n => norm(n) === norm(h.t)));
      if (j) found.set(j.t, { j, doi: w.DOI });
      else for (const n of names) if (!index.byName.has(norm(n)) && cut.every(c => norm(n).includes(c))) { found.set(norm(n), { name: n }); break; }
    }
    return found.size === 1 ? [...found.values()][0] : null;
  }

  function search(index, q, limit = 12) {
    const key = norm(q), is = issns(q)[0];
    if (is) return index.journals.filter(j => j.is.includes(is));
    if (key.length < 2) return [];
    const terms = key.split(" "), out = [];
    if (terms.length === 1 && key.length <= 6) for (const j of index.byInitials.get(key) || []) out.push([1.5, j]);
    if (terms.length > 1) for (const j of abbreviated(index, key)) out.push([1.5, j]);
    const had = new Set(out.map(x => x[1]));
    for (const j of index.journals) {
      const n = " " + norm(j.t);
      if (!had.has(j) && terms.every(w => n.includes(" " + w))) out.push([n === " " + key ? 0 : n.startsWith(" " + key) ? 1 : 2, j]);
    }
    return out.sort((a, b) => a[0] - b[0] || rankFirst(index)(a[1], b[1])).slice(0, limit).map(x => x[1]);
  }

  /* What the badge needs to draw itself. */
  function view(index, j) {
    return { t: j.t, is: j.is, id: j.id, s: j.s, h: j.h, cd: j.cd, n: j.n, p: j.p, co: j.co, oa: j.oa, ca: j.ca, pos: j.pos, ab: j.ab || "", fo: j.fo || "", only: !!j.only, head: headline(j, index.subject), hasAbdc: index.hasAbdc, year: index.year, abdcYear: index.abdcYear };
  }

  const api = { ECON, ECON_MISC, FINANCE, norm, parseCSV, parseScimago, parseABDC, headline, usesAbdc, buildIndex, lookup, fromWorks, withUrl, byPublisher, doiFromUrl, codeFromDoi, codeFromUrl, issnsFromUrl, search, view, pack, unpack, venueFromResult, venueFromProfile };
  root.EJB = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
