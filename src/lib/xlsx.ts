/**
 * A small Excel (.xlsx) writer for one sheet. An .xlsx file is a ZIP of XML
 * parts; they are stored without compression, so no library is needed. Cells
 * are written as text, never as formulas, so phone numbers keep their digits
 * and text typed by a visitor cannot run anything.
 */
type Cell = string | number | null | undefined;

const encoder = new TextEncoder();
const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const le = (value: number, size: 2 | 4) =>
  Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 0xff);

function zip(files: [name: string, text: string][]): Blob {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const path = encoder.encode(name);
    const data = encoder.encode(text);
    const common = [
      ...le(20, 2), // version needed
      ...le(0x0800, 2), // names are UTF-8
      ...le(0, 2), // stored
      ...le(0, 2), // time
      ...le(0x21, 2), // date: 1 January 1980
      ...le(crc32(data), 4),
      ...le(data.length, 4),
      ...le(data.length, 4),
      ...le(path.length, 2),
      ...le(0, 2), // extra field
    ];
    const local = new Uint8Array([...le(0x04034b50, 4), ...common, ...path]);
    parts.push(local, data);
    directory.push(
      new Uint8Array([
        ...le(0x02014b50, 4),
        ...le(20, 2),
        ...common,
        ...le(0, 2), // comment
        ...le(0, 2), // disk
        ...le(0, 2),
        ...le(0, 4), // attributes
        ...le(offset, 4),
        ...path,
      ]),
    );
    offset += local.length + data.length;
  }
  const size = directory.reduce((sum, d) => sum + d.length, 0);
  const end = new Uint8Array([
    ...le(0x06054b50, 4),
    ...le(0, 4),
    ...le(files.length, 2),
    ...le(files.length, 2),
    ...le(size, 4),
    ...le(offset, 4),
    ...le(0, 2),
  ]);
  return new Blob([...parts, ...directory, end], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

const xml = (value: string) =>
  value
    // Characters that XML does not allow would make the file unreadable.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const column = (index: number): string =>
  (index >= 26 ? column(Math.floor(index / 26) - 1) : "") +
  String.fromCharCode(65 + (index % 26));

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const REL =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml";

/** The first row is the header: bold, always visible and with filters. */
export function buildXlsx(sheetName: string, rows: Cell[][]): Blob {
  const header = rows[0] ?? [];
  const widths = header.map((_, i) =>
    Math.min(
      45,
      rows.reduce((w, r) => Math.max(w, String(r[i] ?? "").length), 8) + 3,
    ),
  );
  const range = `A1:${column(Math.max(0, header.length - 1))}${rows.length}`;
  const body = rows
    .map((cells, r) => {
      const style = r === 0 ? ' s="1"' : "";
      const row = cells
        .map((value, c) => {
          if (value === null || value === undefined || value === "") return "";
          const at = `r="${column(c)}${r + 1}"${style}`;
          return typeof value === "number"
            ? `<c ${at}><v>${value}</v></c>`
            : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${row}</row>`;
    })
    .join("");
  const name = xml(sheetName.slice(0, 31));
  return zip([
    [
      "[Content_Types].xml",
      `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`,
    ],
    [
      "_rels/.rels",
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      "xl/workbook.xml",
      `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${name}'!${range.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName></definedNames></workbook>`,
    ],
    [
      "xl/_rels/workbook.xml.rels",
      `${HEAD}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    [
      "xl/styles.xml",
      `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ],
    [
      "xl/worksheets/sheet1.xml",
      `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData><autoFilter ref="${range}"/></worksheet>`,
    ],
  ]);
}
