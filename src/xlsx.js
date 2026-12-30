/* Reads the ABDC .xlsx in the browser, so no outside library is needed. */
"use strict";
var EJBXlsx = (() => {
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
      const text = f.m === 0 ? new TextDecoder().decode(data) : await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
      return new DOMParser().parseFromString(text, "application/xml");
    };
  }
  const tags = (n, t) => [...n.getElementsByTagNameNS("*", t)];
  const txt = n => tags(n, "t").filter(t => t.parentNode.localName !== "rPh").map(t => t.textContent).join("");
  function column(ref) { let n = 0; for (const c of ref.replace(/\d+/g, "")) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; }

  /* Returns the rows of the newest list, judged by the year in the sheet name. */
  async function newestSheet(buf) {
    const read = await unzip(buf);
    const wb = await read("xl/workbook.xml"), rel = await read("xl/_rels/workbook.xml.rels");
    if (!wb || !rel) throw new Error("This .xlsx file could not be read.");
    const target = new Map(tags(rel, "Relationship").map(r => [r.getAttribute("Id"), r.getAttribute("Target")]));
    const year = s => Number((s.getAttribute("name").match(/20\d{2}/) || [0])[0]);
    const s = tags(wb, "sheet").sort((a, b) => year(b) - year(a))[0];
    const id = s.getAttribute("r:id") || s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const path = target.get(id), sheet = await read(path.startsWith("/") ? path.slice(1) : "xl/" + path);
    const sst = await read("xl/sharedStrings.xml"), strings = sst ? tags(sst, "si").map(txt) : [];
    return tags(sheet, "row").map(r => {
      const out = [];
      for (const c of tags(r, "c")) {
        const v = tags(c, "v")[0], t = c.getAttribute("t");
        out[c.getAttribute("r") ? column(c.getAttribute("r")) : out.length] = t === "s" ? strings[Number(v && v.textContent)] : t === "inlineStr" ? txt(c) : v ? v.textContent : "";
      }
      return Array.from(out, x => x || "");
    });
  }
  return { newestSheet };
})();
