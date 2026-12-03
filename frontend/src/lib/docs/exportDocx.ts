import { nameLines } from "./meta";
// Exporta nuestra recreación de la plantilla a .docx (no se usa el archivo original del curso).
// Misma estructura que la hoja en pantalla: portada con logo y tabla de control, historial de
// modificaciones, tabla de contenido, encabezado, pie con «Página X de Y» y el cuerpo.

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  PageBreak,
  PageNumber,
  PageOrientation,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableOfContents,
  TableRow,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
import type { Block, DocDef, DocMeta, Organization } from "./types";

const FONT = "Arial";
const B = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const ALL = { top: B, bottom: B, left: B, right: B };

const run = (text: string, o: { bold?: boolean; size?: number; italics?: boolean; color?: string } = {}) =>
  new TextRun({ text, font: FONT, size: o.size ?? 21, bold: o.bold, italics: o.italics, color: o.color });

const para = (text: string, o: { bold?: boolean; size?: number; after?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; italics?: boolean; color?: string } = {}) =>
  new Paragraph({ alignment: o.align, spacing: { after: o.after ?? 120 }, children: [run(text, o)] });

function cell(text: string, o: { bold?: boolean; shade?: string; width?: number; span?: number; size?: number; label?: string; minH?: number } = {}) {
  const children: Paragraph[] = [];
  if (o.label !== undefined) children.push(para(o.label, { size: o.size ?? 20, after: 40 }));
  children.push(para(text, { bold: o.bold, size: o.size ?? 18, after: 0, color: o.label !== undefined ? "1F3A8A" : undefined }));
  return new TableCell({
    children,
    columnSpan: o.span,
    width: o.width ? { size: o.width, type: WidthType.PERCENTAGE } : undefined,
    shading: o.shade ? { type: ShadingType.CLEAR, color: "auto", fill: o.shade } : undefined,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    borders: ALL,
  });
}

function table(b: Extract<Block, { t: "table" }>, italicHead: boolean): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  if (b.caption) out.push(para(b.caption, { bold: true, size: 18, after: 60 }));
  out.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: b.head.map((h, i) =>
            new TableCell({
              children: [new Paragraph({ children: [run(h, { bold: !b.compactHead, italics: italicHead, size: 18 })] })],
              width: b.widths ? { size: b.widths[i], type: WidthType.PERCENTAGE } : undefined,
              shading: { type: ShadingType.CLEAR, color: "auto", fill: b.compactHead ? "F2F2F2" : "D9D9D9" },
              margins: { top: 40, bottom: 40, left: 80, right: 80 },
              borders: ALL,
            }),
          ),
        }),
        ...b.rows.map((r) => new TableRow({ children: r.map((c, i) => cell(c || " ", { width: b.widths?.[i] })) })),
      ],
    }),
  );
  out.push(para("", { after: 80 }));
  return out;
}

function body(def: DocDef, sections: Record<string, string>, meta: DocMeta): (Paragraph | Table)[] {
  const out: (Paragraph | Table)[] = [];
  for (const b of def.body) {
    switch (b.t) {
      case "h1":
        out.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 120 }, children: [run(`${b.n} ${b.text}`, { bold: true, size: 26, color: "000000" })] }));
        break;
      case "h2":
        out.push(new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 160, after: 100 }, children: [run(`${b.n} ${b.text}`, { bold: true, size: 22, color: "000000" })] }));
        break;
      case "p":
        out.push(para(b.text.replaceAll("{validez}", meta.validUntil)));
        break;
      case "ul":
        b.items.forEach((it) => out.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [run(it)] })));
        out.push(para("", { after: 60 }));
        break;
      case "agent": {
        const text = sections[b.id];
        (text || `[${b.hint}: pendiente]`).split(/\n+/).forEach((t) => out.push(para(t, { italics: !text, color: text ? undefined : "808080" })));
        break;
      }
      case "table":
        out.push(...table(b, def.id === "plan-capacitacion"));
        break;
      case "form":
        out.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: b.rows.map(
              (row) =>
                new TableRow({
                  height: { value: Math.max(...row.map((c) => (c.minH ?? 30) * 15)), rule: "atLeast" },
                  children: row.map((c) => cell(c.value ?? "", { label: c.label, span: c.span, size: 20 })),
                }),
            ),
          }),
        );
        break;
      case "signature":
        out.push(para(b.role, { after: 0 }), para(b.name, { after: 600 }), para("_________________________", { after: 0 }), para("[firma]", { color: "555555" }));
        break;
      case "pagebreak":
        out.push(new Paragraph({ children: [new PageBreak()] }));
        break;
    }
  }
  return out;
}

async function logoRun(dataUrl: string): Promise<ImageRun | null> {
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  const dims = await new Promise<{ w: number; h: number }>((res) => {
    const img = new Image();
    img.onload = () => res({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => res({ w: 200, h: 80 });
    img.src = dataUrl;
  });
  const scale = Math.min(320 / dims.w, 140 / dims.h, 1);
  return new ImageRun({ type: m[1] === "png" ? "png" : "jpg", data: bytes, transformation: { width: Math.round(dims.w * scale), height: Math.round(dims.h * scale) } });
}

export async function exportDocx(def: DocDef, meta: DocMeta, org: Organization, sections: Record<string, string>): Promise<Blob> {
  const land = def.orientation === "landscape";
  const header = new Header({
    children: [
      new Paragraph({
        tabStops: [{ type: TabStopType.RIGHT, position: land ? 14000 : 9000 }],
        border: { bottom: B },
        children: [run(org.name, { size: 18 }), run(`\t${org.confidentiality}`, { size: 18 })],
      }),
    ],
  });
  const footer = new Footer({
    children: [
      new Paragraph({
        tabStops: [
          { type: TabStopType.CENTER, position: land ? 7000 : 4500 },
          { type: TabStopType.RIGHT, position: land ? 14000 : 9000 },
        ],
        border: { top: B },
        children: [
          run(def.footerTitle ?? def.title, { size: 16 }),
          run(`\tver. ${meta.version} del ${meta.date}\tPágina `, { size: 16 }),
          new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, bold: true }),
          run(" de ", { size: 16 }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16, bold: true }),
        ],
      }),
    ],
  });

  const front: (Paragraph | Table | TableOfContents)[] = [];
  if (def.frontMatter) {
    const logo = org.logo ? await logoRun(org.logo) : null;
    front.push(
      ...Array.from({ length: 8 }, () => para("", { after: 120 })),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [logo ?? run("[logo de la organización]", { size: 18 })] }),
      ...nameLines(org.name).map((l, i, all) => para(l, { align: AlignmentType.CENTER, size: 22, bold: true, after: i === all.length - 1 ? 800 : 0 })),
      para(def.title.toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 28, after: 400 }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          ["Código", meta.code],
          ["Versión:", meta.version],
          ["Fecha de la versión:", meta.date],
          ["Creado por:", meta.createdBy],
          ["Aprobado por:", meta.approvedBy],
          ["Nivel de confidencialidad:", org.confidentiality],
        ].map(
          ([k, v]) =>
            new TableRow({
              height: { value: 520, rule: "atLeast" },
              children: [
                new TableCell({ width: { size: 26, type: WidthType.PERCENTAGE }, borders: { top: B, bottom: B, left: NONE, right: B }, children: [para(k, { size: 18, after: 0 })] }),
                new TableCell({ borders: { top: B, bottom: B, left: NONE, right: NONE }, children: [para(v, { size: 18, after: 0 })] }),
              ],
            }),
        ),
      }),
      new Paragraph({ children: [new PageBreak()] }),
      para("Historial de modificaciones", { bold: true, size: 26, after: 160 }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({ children: ["Fecha", "Versión", "Creado por", "Descripción de la modificación"].map((h, i) => cell(h, { bold: true, width: [15, 11, 22, 52][i] })) }),
          ...[...meta.history, ...Array.from({ length: Math.max(0, 7 - meta.history.length) }, () => null)].map(
            (h) => new TableRow({ height: { value: 380, rule: "atLeast" }, children: [h?.date ?? "", h?.version ?? "", h?.author ?? "", h?.description ?? ""].map((t) => cell(t)) }),
          ),
        ],
      }),
      para("", { after: 400 }),
      para("Tabla de contenido", { bold: true, size: 26, after: 160 }),
      new TableOfContents("Tabla de contenido", { hyperlink: true, headingStyleRange: "1-2" }),
      new Paragraph({ children: [new PageBreak()] }),
    );
  } else if (def.heading) {
    front.push(para(def.heading, { bold: true, size: 26, after: 240 }));
  }

  const doc = new Document({
    creator: "Agente de Indicadores · PIMS",
    title: def.title,
    features: { updateFields: true },
    styles: { default: { document: { run: { font: FONT, size: 21 } } } },
    sections: [
      {
        properties: {
          titlePage: def.frontMatter,
          page: {
            size: land ? { orientation: PageOrientation.LANDSCAPE, width: 11906, height: 16838 } : { width: 11906, height: 16838 },
            margin: { top: 1417, bottom: 1417, left: 1417, right: 1134 },
          },
        },
        headers: { default: header, first: def.frontMatter ? new Header({ children: [] }) : header },
        footers: { default: footer, first: def.frontMatter ? new Footer({ children: [] }) : footer },
        children: [...front, ...body(def, sections, meta)],
      },
    ],
  });
  return Packer.toBlob(doc);
}
