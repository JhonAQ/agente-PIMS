import "server-only";
import JSZip from "jszip";
import type { Block, DocDef } from "@/lib/docs/types";

// Convierte una plantilla .docx subida en NUESTRA recreación (DocDef). El archivo original no se guarda
// ni se exporta: solo se lee su estructura (títulos, párrafos, viñetas, tablas y [campos]).

interface Para {
  kind: "p";
  text: string;
  style: string;
  bold: boolean;
  list: boolean;
  level: number;
}
interface Tbl {
  kind: "tbl";
  rows: string[][];
}
type Node = Para | Tbl;

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function paraText(xml: string): string {
  let out = "";
  for (const m of xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) out += m[1] !== undefined ? decode(m[1]) : " ";
  return out.replace(/\s+/g, " ").trim();
}

function parsePara(xml: string, styles: Record<string, string>): Para {
  const styleId = /<w:pStyle w:val="([^"]+)"/.exec(xml)?.[1] ?? "";
  const style = (styles[styleId] ?? styleId).toLowerCase();
  const bold = /<w:b\/>|<w:b w:val="(1|true)"\/>/.test(xml);
  const list = /<w:numPr>/.test(xml) && !/heading|título|titulo/.test(style);
  const level = Number(/<w:ilvl w:val="(\d+)"/.exec(xml)?.[1] ?? 0);
  return { kind: "p", text: paraText(xml), style, bold, list, level };
}

/** Recorre los hijos de primer nivel de <w:body> en orden (párrafos y tablas) */
function topLevel(body: string): { tag: "p" | "tbl"; xml: string }[] {
  const out: { tag: "p" | "tbl"; xml: string }[] = [];
  const re = /<(\/?)w:(tbl|p)\b[^>]*?(\/?)>/g;
  let depth = 0;
  let start = -1;
  let tag: "p" | "tbl" = "p";
  for (let m; (m = re.exec(body)); ) {
    const closing = m[1] === "/";
    const selfClosing = m[3] === "/";
    const t = m[2] as "p" | "tbl";
    if (!closing && !selfClosing) {
      if (depth === 0) {
        start = m.index;
        tag = t;
      }
      depth++;
    } else if (closing) {
      depth--;
      if (depth === 0 && start >= 0) {
        out.push({ tag, xml: body.slice(start, re.lastIndex) });
        start = -1;
      }
    } else if (selfClosing && depth === 0) {
      out.push({ tag: t, xml: m[0] });
    }
  }
  return out;
}

function parseTable(xml: string): Tbl {
  const rows: string[][] = [];
  for (const r of xml.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)) {
    const cells = [...r[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)].map((c) => [...c[0].matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((p) => paraText(p[0])).filter(Boolean).join(" "));
    rows.push(cells);
  }
  return { kind: "tbl", rows };
}

const isHeading = (p: Para, n: 1 | 2) => {
  if (/heading ?[1-9]|título ?[1-9]|titulo ?[1-9]/.test(p.style)) return Number(/(\d)/.exec(p.style)?.[1] ?? 1) === n || (n === 2 && Number(/(\d)/.exec(p.style)?.[1]) > 2);
  return false;
};

export interface ParsedTemplate {
  def: DocDef;
  fields: string[];
  stats: { headings: number; tables: number; agentSections: number; paragraphs: number };
}

export async function parseDocx(buf: ArrayBuffer, fileName: string): Promise<ParsedTemplate> {
  const zip = await JSZip.loadAsync(buf);
  const docXml = await zip.file("word/document.xml")?.async("string");
  if (!docXml) throw new Error("El archivo no es un documento de Word válido (.docx)");
  const stylesXml = (await zip.file("word/styles.xml")?.async("string")) ?? "";
  const styles: Record<string, string> = {};
  for (const m of stylesXml.matchAll(/<w:style\b[^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<w:name w:val="([^"]+)"/g)) styles[m[1]] = m[2];
  const landscape = /<w:pgSz[^>]*w:orient="landscape"/.test(docXml);

  const body = /<w:body>([\s\S]*)<\/w:body>/.exec(docXml)?.[1] ?? "";
  const nodes: Node[] = topLevel(body).map((n) => (n.tag === "tbl" ? parseTable(n.xml) : parsePara(n.xml, styles)));

  // Título: estilo Title / Título, o el primer párrafo en negrita antes del primer encabezado
  const titleNode = nodes.find((n): n is Para => n.kind === "p" && !!n.text && (/^title$|^título$|^titulo$/.test(n.style) || (n.bold && n.text.length < 120 && !/^\[logo|^\[nombre/i.test(n.text))));
  const baseName = fileName.replace(/\.docx$/i, "").replace(/_ES$/i, "").replace(/[_-]+/g, " ").trim();
  let title = titleNode?.text.replace(/^\[|\]$/g, "") ?? baseName;
  if (/título de su documento/i.test(title)) title = baseName;
  title = title.charAt(0).toUpperCase() + title.slice(1).toLowerCase().replace(/\b(iso|iec|pims|sgsi|arco)\b/gi, (w) => w.toUpperCase());

  const hasControl = nodes.some((n) => n.kind === "tbl" && n.rows.some((r) => /^código/i.test(r[0] ?? "")) && n.rows.some((r) => /^versión/i.test(r[0] ?? "")));
  const hasHistory = nodes.some((n) => n.kind === "p" && /historial de modificaciones/i.test(n.text));

  // El cuerpo empieza en el primer encabezado de nivel 1 que no sea parte del frente (historial / tabla de contenido)
  const firstBody = nodes.findIndex((n) => n.kind === "p" && isHeading(n, 1) && !/historial|contenido/i.test(n.text));
  const bodyNodes = firstBody >= 0 ? nodes.slice(firstBody) : nodes.filter((n) => n !== titleNode);

  const blocks: Block[] = [];
  const agentSections: { id: string; title: string }[] = [];
  let h1 = 0;
  let h2 = 0;
  let currentTitle = "";
  let sectionHasContent = false;
  let ul: string[] = [];
  const flushUl = () => {
    if (ul.length) blocks.push({ t: "ul", items: ul });
    ul = [];
  };
  const closeSection = () => {
    flushUl();
    // Encabezado sin contenido propio: lo redacta el agente
    if (currentTitle && !sectionHasContent) {
      const id = `s${agentSections.length + 1}`;
      const hint = currentTitle.replace(/^[\d.]+\s*/, "").replace(/^\[|\]$/g, "");
      agentSections.push({ id, title: currentTitle.replace(/\[|\]/g, "") });
      blocks.push({ t: "agent", id, hint: hint.charAt(0).toUpperCase() + hint.slice(1) });
    }
  };

  for (const n of bodyNodes) {
    if (n.kind === "tbl") {
      flushUl();
      if (!n.rows.length) continue;
      const width = Math.max(...n.rows.map((r) => r.length));
      const norm = n.rows.map((r) => [...r, ...Array(width - r.length).fill("")]);
      const filledRows = norm.slice(1).filter((r) => r.some((c) => c));
      const blank = norm.slice(1).filter((r) => !r.some((c) => c)).slice(0, Math.max(0, 4 - filledRows.length));
      blocks.push({ t: "table", head: norm[0], rows: [...filledRows, ...blank], compactHead: true });
      sectionHasContent = true;
      continue;
    }
    if (!n.text) continue;
    const level = isHeading(n, 1) ? 1 : isHeading(n, 2) ? 2 : 0;
    if (level) {
      closeSection();
      const raw = n.text.replace(/^[\d.]+\s*/, "").replace(/^\[|\]$/g, "");
      const clean = raw.charAt(0).toUpperCase() + raw.slice(1);
      if (level === 1) {
        h1++;
        h2 = 0;
        blocks.push({ t: "h1", n: `${h1}.`, text: clean.replace(/^\[|\]$/g, "") });
        currentTitle = `${h1}. ${clean}`;
      } else {
        h2++;
        blocks.push({ t: "h2", n: `${h1}.${h2}.`, text: clean.replace(/^\[|\]$/g, "") });
        currentTitle = `${h1}.${h2}. ${clean}`;
      }
      sectionHasContent = false;
      continue;
    }
    // Un párrafo que es solo un [marcador] largo se convierte en sección del agente
    if (!n.list && /^\[[^\]]{12,}\]$/.test(n.text) && !/^\[(cargo|nombre|firma|fecha)\]$/i.test(n.text)) {
      flushUl();
      const id = `s${agentSections.length + 1}`;
      agentSections.push({ id, title: n.text.slice(1, -1) });
      blocks.push({ t: "agent", id, hint: n.text.slice(1, -1) });
      sectionHasContent = true;
      continue;
    }
    if (n.list) ul.push(n.text);
    else {
      flushUl();
      blocks.push({ t: "p", text: n.text });
    }
    sectionHasContent = true;
  }
  closeSection();

  const fields = [...new Set([...docXml.matchAll(/\[([^\]]{2,60})\]/g)].map((m) => decode(m[1])))].filter((f) => !/^\d/.test(f));
  const id = `tpl:${baseName.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48)}`;
  return {
    def: {
      id,
      title,
      kind: "DOC",
      clause: "",
      template: fileName,
      orientation: landscape ? "landscape" : "portrait",
      frontMatter: hasControl || hasHistory,
      heading: hasControl || hasHistory ? undefined : title,
      body: blocks,
      agentSections,
    },
    fields,
    stats: {
      headings: blocks.filter((b) => b.t === "h1" || b.t === "h2").length,
      tables: blocks.filter((b) => b.t === "table").length,
      agentSections: agentSections.length,
      paragraphs: blocks.filter((b) => b.t === "p").length,
    },
  };
}
