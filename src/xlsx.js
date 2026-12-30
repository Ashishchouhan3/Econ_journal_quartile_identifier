/* Reads the ABDC .xlsx in the browser, so no outside library is needed.
   Works on the text of the XML, because Chrome's background part has no page to parse it with. */
"use strict";
var EJBXlsx = (() => {
  const decode = s => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (m, h, d, n) =>
    n ? { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[n.toLowerCase()] : (c => (c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ""))(h ? parseInt(h, 16) : Number(d)));
  /* Every <name> element as {a: attributes, x: inner text}, whatever its namespace prefix. */
  function tags(xml, name) {
    const out = [], re = new RegExp(`<(?:\\w+:)?${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g");
    for (const m of xml.matchAll(re)) out.push({ a: m[1], x: m[2] || "" });
    return out;
  }
  const attr = (t, n) => { const m = t.a.match(new RegExp(`(?:^|\\s)${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`)); return m ? decode(m[1] != null ? m[1] : m[2]) : ""; };
  /* rPh holds reading hints for Asian text, not cell content. */
  const words = x => tags(x.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t").map(t => decode(t.x)).join("");
  function column(ref) { let n = 0; for (const c of ref.replace(/\d+/g, "")) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; }

  async function unzip(buf) {
    const v = new DataView(buf), u = new Uint8Array(buf);
    let e = buf.byteLength - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("This is not a readable .xlsx file. If it is an old .xls file, save it as .xlsx or .csv first.");
    const files = new Map();
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n > 0; n--) {
      const nl = v.getUint16(p + 28, true);
      files.set(new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)), { m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
    return async name => {
      const f = files.get(name);
      if (!f) return null;
      const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true);
      const data = u.subarray(s, s + f.size);
      return f.m === 0 ? new TextDecoder().decode(data) : new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    };
  }

  /* Returns the rows of the newest list, judged by the year in the sheet name. */
  async function newestSheet(buf) {
    const read = await unzip(buf);
    const wb = await read("xl/workbook.xml"), rel = await read("xl/_rels/workbook.xml.rels");
    if (!wb || !rel) throw new Error("This .xlsx file could not be read.");
    const target = new Map(tags(rel, "Relationship").map(r => [attr(r, "Id"), attr(r, "Target")]));
    const year = s => Number((attr(s, "name").match(/20\d{2}/) || [0])[0]);
    const s = tags(wb, "sheet").sort((a, b) => year(b) - year(a))[0];
    const path = s && target.get(attr(s, "\\w+:id")), sheet = path && await read(path.startsWith("/") ? path.slice(1) : "xl/" + path);
    if (!sheet) throw new Error("This .xlsx file could not be read.");
    const sst = await read("xl/sharedStrings.xml"), strings = sst ? tags(sst, "si").map(t => words(t.x)) : [];
    return tags(sheet, "row").map(r => {
      const out = [];
      for (const c of tags(r.x, "c")) {
        const v = tags(c.x, "v")[0], t = attr(c, "t"), ref = attr(c, "r");
        out[ref ? column(ref) : out.length] = t === "s" ? strings[Number(v && v.x)] : t === "inlineStr" ? words(c.x) : v ? decode(v.x) : "";
      }
      return Array.from(out, x => x || "");
    });
  }
  return { newestSheet, decode };
})();
