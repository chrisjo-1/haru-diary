// 일기를 워드(.docx)·엑셀(.xlsx)·텍스트(.txt)로 내보낸다. 외부 라이브러리 없이 압축 없는 zip으로 만든다.
export type ExportEntry = {
  date: string;
  text: string;
  photos: string[];
  tr: Record<string, { src: string; text: string }>;
  meta?: { format?: string; to?: string; q?: string };
};

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const dayName = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return DOW[new Date(y, m - 1, d).getDay()];
};
const longDate = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일 ${dayName(k)}요일`;
};
const sorted = (list: ExportEntry[]) => [...list].sort((a, b) => (a.date < b.date ? -1 : 1));
const LANGS = [["en", "영어"], ["ja", "일본어"]] as const;
const fmtName = (e: ExportEntry) => (e.meta?.format === "letter" ? "편지" : e.meta?.format === "qa" ? "질문" : "일기");
// 본문 앞뒤에 붙는 형식 문구 (편지: To./From., 질문: Q.)
const head = (e: ExportEntry) =>
  e.meta?.format === "letter" ? `To. ${e.meta.to || "　"}에게` : e.meta?.format === "qa" && e.meta.q ? `Q. ${e.meta.q}` : "";
const tail = (e: ExportEntry) => (e.meta?.format === "letter" ? "From. 나" : "");

/* ---------- zip ---------- */
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function zip(files: Record<string, string>): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const nb = enc.encode(name);
    const data = enc.encode(content);
    const crc = crc32(data);
    const head = new Uint8Array(30 + nb.length);
    const h = new DataView(head.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint16(6, 0x0800, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true);
    h.setUint32(22, data.length, true);
    h.setUint16(26, nb.length, true);
    head.set(nb, 30);
    const cen = new Uint8Array(46 + nb.length);
    const c = new DataView(cen.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true);
    c.setUint16(28, nb.length, true);
    c.setUint32(42, offset, true);
    cen.set(nb, 46);
    parts.push(head, data);
    central.push(cen);
    offset += head.length + data.length;
  }
  const size = central.reduce((s, x) => s + x.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, central.length, true);
  e.setUint16(10, central.length, true);
  e.setUint32(12, size, true);
  e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end] as BlobPart[]);
}

const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELS = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="FILE"/></Relationships>`;

/* ---------- 워드 ---------- */
export function toDocx(list: ExportEntry[]): Blob {
  const FONT = '<w:rFonts w:ascii="Malgun Gothic" w:eastAsia="Malgun Gothic" w:hAnsi="Malgun Gothic"/>';
  const para = (t: string, rpr = "", ppr = "") =>
    `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}<w:r><w:rPr>${FONT}${rpr}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r></w:p>`;
  const lines = (t: string) => t.split("\n").map((l) => para(l, '<w:sz w:val="22"/>', '<w:spacing w:after="60" w:line="320" w:lineRule="auto"/>')).join("");
  let body = para("하루 일기장", '<w:b/><w:sz w:val="36"/>', '<w:spacing w:after="120"/>');
  body += para(`일기 ${list.length}편 · ${new Date().toLocaleDateString("ko-KR")} 내보냄`, '<w:color w:val="6A7288"/><w:sz w:val="20"/>', '<w:spacing w:after="360"/>');
  sorted(list).forEach((e, i) => {
    const br = i > 0 ? '<w:pageBreakBefore/>' : "";
    body += para(longDate(e.date), '<w:b/><w:sz w:val="30"/><w:color w:val="1C2233"/>', `${br}<w:spacing w:after="80"/>`);
    body += para(fmtName(e), '<w:color w:val="6A7288"/><w:sz w:val="18"/>', '<w:spacing w:after="200"/>');
    if (head(e)) body += para(head(e), '<w:b/><w:sz w:val="24"/>', '<w:spacing w:after="160"/>');
    body += lines(e.text || "(글 없음)");
    if (tail(e)) body += para(tail(e), '<w:sz w:val="22"/>', '<w:jc w:val="right"/><w:spacing w:before="160"/>');
    if (e.photos.length) body += para(`사진 ${e.photos.length}장`, '<w:color w:val="6A7288"/><w:sz w:val="20"/>', '<w:spacing w:before="120"/>');
    for (const [l, name] of LANGS) {
      if (!e.tr[l]) continue;
      body += para(name, '<w:b/><w:color w:val="6A7288"/><w:sz w:val="20"/>', '<w:spacing w:before="240" w:after="60"/>');
      body += lines(e.tr[l].text);
    }
  });
  const doc = `${XML}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1300" w:bottom="1440" w:left="1300" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return new Blob([zip({
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    "_rels/.rels": RELS.replace("FILE", "word/document.xml"),
    "word/document.xml": doc,
  })], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

/* ---------- 엑셀 ---------- */
export function toXlsx(list: ExportEntry[]): Blob {
  const cell = (t: string, s: number) => `<c t="inlineStr" s="${s}"><is><t xml:space="preserve">${esc(t)}</t></is></c>`;
  const num = (n: number) => `<c s="1"><v>${n}</v></c>`;
  const cols = ["날짜", "요일", "형식", "받는 사람·질문", "일기", "영어 번역", "일본어 번역", "사진 수"];
  let rows = `<row>${cols.map((h) => cell(h, 2)).join("")}</row>`;
  for (const e of sorted(list)) {
    const extra = e.meta?.format === "letter" ? e.meta.to ?? "" : e.meta?.format === "qa" ? e.meta.q ?? "" : "";
    rows += `<row>${cell(e.date, 1)}${cell(dayName(e.date), 1)}${cell(fmtName(e), 1)}${cell(extra, 1)}${cell(e.text, 1)}${cell(e.tr.en?.text ?? "", 1)}${cell(e.tr.ja?.text ?? "", 1)}${num(e.photos.length)}</row>`;
  }
  const sheet = `${XML}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="12" customWidth="1"/><col min="2" max="3" width="6" customWidth="1"/><col min="4" max="4" width="24" customWidth="1"/><col min="5" max="7" width="60" customWidth="1"/><col min="8" max="8" width="8" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`;
  const styles = `${XML}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Malgun Gothic"/></font><font><b/><sz val="11"/><name val="Malgun Gothic"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF1F8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return new Blob([zip({
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": RELS.replace("FILE", "xl/workbook.xml"),
    "xl/workbook.xml": `${XML}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="일기" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": sheet,
    "xl/styles.xml": styles,
  })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/* ---------- 텍스트 ---------- */
export function toTxt(list: ExportEntry[]): Blob {
  const out: string[] = [`하루 일기장 · 일기 ${list.length}편`, ""];
  for (const e of sorted(list)) {
    out.push("━━━━━━━━━━━━━━━━━━━━", `${longDate(e.date)} · ${fmtName(e)}`, "");
    if (head(e)) out.push(head(e), "");
    out.push(e.text || "(글 없음)");
    if (tail(e)) out.push("", tail(e));
    if (e.photos.length) out.push("", `[사진 ${e.photos.length}장]`);
    for (const [l, name] of LANGS) if (e.tr[l]) out.push("", `[${name}]`, e.tr[l].text);
    out.push("");
  }
  // 윈도 메모장에서도 한글이 깨지지 않도록 BOM과 CRLF를 쓴다.
  return new Blob(["﻿" + out.join("\r\n")], { type: "text/plain;charset=utf-8" });
}
