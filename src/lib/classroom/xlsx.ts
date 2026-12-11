// Minimal .xlsx writer for teacher downloads: several sheets, a fixed set of cell styles, merged headers and frozen panes.
// Strings are written as inline text, so Excel never runs a nickname as a formula or turns "3/5" into a date.
// shortcut: parts are stored uncompressed, fine for a class-sized table (tens of KB); compress if a download reaches megabytes.

// The order is the style's index in styles.xml (cellXfs) below.
const STYLES = ["plain", "title", "head", "text", "center", "strong", "excused", "todo"] as const;
export type XlsxStyle = (typeof STYLES)[number];
export interface XlsxCell { value: string | number | null; style: XlsxStyle }
export interface XlsxSheet {
  name: string;
  rows: XlsxCell[][];
  // Column widths in characters, and heights in points for the rows (0-based) that need more than one line.
  widths: number[];
  heights: Record<number, number>;
  // 0-based [firstRow, firstColumn, lastRow, lastColumn].
  merges: [number, number, number, number][];
  frozen: { rows: number; columns: number };
}

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_RELS = "http://schemas.openxmlformats.org/package/2006/relationships";
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

// Excel refuses a file that holds a character XML 1.0 forbids.
const escape = (text: string) => text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function columnName(index: number): string {
  let name = "";
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) name = String.fromCharCode(65 + (rest - 1) % 26) + name;
  return name;
}
const ref = (row: number, column: number) => `${columnName(column)}${row + 1}`;

const font = (extra: string) => `<font>${extra}<name val="맑은 고딕"/></font>`;
const fill = (rgb: string) => `<fill><patternFill patternType="solid"><fgColor rgb="${rgb}"/></patternFill></fill>`;
const side = (name: string) => `<${name} style="thin"><color rgb="FFC3CBD8"/></${name}>`;
const xf = (fontId: number, fillId: number, borderId: number, alignment: string) => `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${alignment}/></xf>`;
const CENTER = 'horizontal="center" vertical="center" wrapText="1"';
// Colors follow the assessment screen: blue header, lavender for excused lessons, warm for unfinished work.
const STYLES_XML = `${HEAD}<styleSheet xmlns="${MAIN}">`
  + `<fonts count="4">${font('<sz val="11"/>')}${font('<b/><sz val="11"/>')}${font('<b/><sz val="13"/>')}${font('<sz val="11"/><color rgb="FF5A4D80"/>')}</fonts>`
  + `<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill("FFEAF1FC")}${fill("FFEBE5F7")}${fill("FFFDE9CF")}</fills>`
  + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map(side).join("")}<diagonal/></border></borders>`
  + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
  + `<cellXfs count="${STYLES.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(2, 0, 0, 'vertical="center"')}${xf(1, 2, 1, CENTER)}${xf(0, 0, 1, 'vertical="center" wrapText="1"')}${xf(0, 0, 1, CENTER)}${xf(1, 0, 1, CENTER)}${xf(3, 3, 1, CENTER)}${xf(0, 4, 1, CENTER)}</cellXfs>`
  + '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

function sheetXml(sheet: XlsxSheet, first: boolean): string {
  const { rows: frozenRows, columns: frozenColumns } = sheet.frozen;
  const rows = sheet.rows.map((cells, row) => `<row r="${row + 1}"${sheet.heights[row] ? ` ht="${sheet.heights[row]}" customHeight="1"` : ""}>${cells.map(({ value, style }, column) => {
    const open = `<c r="${ref(row, column)}" s="${STYLES.indexOf(style)}"`;
    if (value === null || value === "") return `${open}/>`;
    return typeof value === "number" ? `${open}><v>${value}</v></c>` : `${open} t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
  }).join("")}</row>`).join("");
  // A printed record fits the page width in landscape.
  return `${HEAD}<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
    + `<sheetViews><sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ""}><pane xSplit="${frozenColumns}" ySplit="${frozenRows}" topLeftCell="${ref(frozenRows, frozenColumns)}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>`
    + `<cols>${sheet.widths.map((width, column) => `<col min="${column + 1}" max="${column + 1}" width="${width}" customWidth="1"/>`).join("")}</cols>`
    + `<sheetData>${rows}</sheetData>`
    + (sheet.merges.length ? `<mergeCells count="${sheet.merges.length}">${sheet.merges.map(([row, column, lastRow, lastColumn]) => `<mergeCell ref="${ref(row, column)}:${ref(lastRow, lastColumn)}"/>`).join("")}</mergeCells>` : "")
    // Excel's own default margins: it writes them whenever it writes pageSetup, and other spreadsheet programs may expect the pair.
    + '<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// A ZIP archive of stored (uncompressed) files: local headers and data, then the central directory, then its end record.
function zip(files: [name: string, content: string][]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const entries = files.map(([name, content]) => ({ name: encoder.encode(name), data: encoder.encode(content) }));
  const directorySize = entries.reduce((sum, { name }) => sum + 46 + name.length, 0);
  const directoryOffset = entries.reduce((sum, { name, data }) => sum + 30 + name.length + data.length, 0);
  const bytes = new Uint8Array(directoryOffset + directorySize + 22);
  const view = new DataView(bytes.buffer);
  let local = 0, central = directoryOffset;
  for (const { name, data } of entries) {
    const crc = crc32(data);
    // Shared by both headers: version 2.0, UTF-8 names, stored, the earliest DOS date (1980-01-01), checksum and sizes.
    const common = (at: number) => { view.setUint16(at, 20, true); view.setUint16(at + 2, 0x0800, true); view.setUint16(at + 8, 0x21, true); view.setUint32(at + 10, crc, true); view.setUint32(at + 14, data.length, true); view.setUint32(at + 18, data.length, true); view.setUint16(at + 22, name.length, true); };
    view.setUint32(central, 0x02014b50, true); view.setUint16(central + 4, 20, true); common(central + 6); view.setUint32(central + 42, local, true); bytes.set(name, central + 46);
    central += 46 + name.length;
    view.setUint32(local, 0x04034b50, true); common(local + 4); bytes.set(name, local + 30); bytes.set(data, local + 30 + name.length);
    local += 30 + name.length + data.length;
  }
  view.setUint32(central, 0x06054b50, true); view.setUint16(central + 8, entries.length, true); view.setUint16(central + 10, entries.length, true); view.setUint32(central + 12, directorySize, true); view.setUint32(central + 16, directoryOffset, true);
  return bytes;
}

// Excel allows 31 characters in a sheet name and none of [ ] : * ? / \.
const sheetName = (name: string) => escape(name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31));

export function xlsx(sheets: readonly XlsxSheet[]): Uint8Array<ArrayBuffer> {
  const part = (index: number) => `worksheets/sheet${index + 1}.xml`;
  return zip([
    ["[Content_Types].xml", `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, index) => `<Override PartName="/xl/${part(index)}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
    ["_rels/.rels", `${HEAD}<Relationships xmlns="${PACKAGE_RELS}"><Relationship Id="rId1" Type="${RELS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><bookViews><workbookView/></bookViews><sheets>${sheets.map((sheet, index) => `<sheet name="${sheetName(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`).join("")}</sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `${HEAD}<Relationships xmlns="${PACKAGE_RELS}">${sheets.map((_, index) => `<Relationship Id="rId${index + 1}" Type="${RELS}/worksheet" Target="${part(index)}"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${RELS}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml", STYLES_XML],
    ...sheets.map((sheet, index): [string, string] => [`xl/${part(index)}`, sheetXml(sheet, index === 0)]),
  ]);
}
