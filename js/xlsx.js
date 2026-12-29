/* Küçük .xlsx okuyucu: ilk sayfayı satır dizisine çevirir. Ek kütüphane yoktur, dosya tarayıcıdan çıkmaz. */
(function (root) {
  async function unzip(buf) {
    const dv = new DataView(buf), out = {}; let e = buf.byteLength - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("Geçerli bir .xlsx veya .zip değil.");
    let p = dv.getUint32(e + 16, true);
    for (let n = dv.getUint16(e + 10, true); n--;) {
      const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl));
      out[name] = async () => {
        const st = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = new Uint8Array(buf, st, size);
        return method === 0 ? raw.slice().buffer : new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
      };
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  const tags = (n, t) => [...n.getElementsByTagNameNS("*", t)];
  async function readXlsx(buf) {
    const z = await unzip(buf), xml = async f => new DOMParser().parseFromString(new TextDecoder().decode(await z[f]()), "application/xml");
    const shared = z["xl/sharedStrings.xml"] ? tags(await xml("xl/sharedStrings.xml"), "si").map(s => tags(s, "t").map(t => t.textContent).join("")) : [];
    const wb = await xml("xl/workbook.xml"), rel = await xml("xl/_rels/workbook.xml.rels");
    const rid = tags(wb, "sheet")[0].getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
    const target = tags(rel, "Relationship").find(r => r.getAttribute("Id") === rid).getAttribute("Target");
    const sheet = await xml(target.startsWith("/") ? target.slice(1) : "xl/" + target);
    return tags(sheet, "row").map(r => {
      const row = [];
      tags(r, "c").forEach((c, i) => {
        const ref = (c.getAttribute("r") || "").replace(/\d/g, ""), col = ref ? [...ref].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : i;
        const v = tags(c, "v")[0], ty = c.getAttribute("t");
        row[col] = ty === "s" ? shared[+v.textContent] : ty === "inlineStr" ? tags(c, "t").map(t => t.textContent).join("") : v ? v.textContent : "";
      });
      return Array.from(row, x => x == null ? "" : x);
    }).filter(r => r.some(x => x !== ""));
  }
  root.readXlsx = readXlsx; root.unzip = unzip;
})(self);
