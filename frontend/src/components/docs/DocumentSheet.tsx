"use client";

// Dibuja una plantilla (DocDef) como hojas A4 iguales a las del curso: portada con logo y tabla de control,
// historial de modificaciones, tabla de contenido, encabezado y pie con «Página X de Y».
// La paginación es real: se mide cada bloque y se reparte en hojas. La misma salida se imprime a PDF.

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Database } from "lucide-react";
import type { Block, DocDef, DocMeta, Organization } from "@/lib/docs/types";
import { nameLines } from "@/lib/docs/meta";
import { CHARS_PER_TICK, ROW_MS, tableSections, typingMs } from "@/lib/docs/fill";

export interface SheetProps {
  def: DocDef;
  meta: DocMeta;
  org: Organization;
  sections: Record<string, string>;
  activeSection?: string | null;
  /** Mientras el agente escribe, la vista sigue su cursor */
  follow?: boolean;
  editable?: boolean;
  onEditSection?: (id: string, text: string) => void;
  onEvidence?: (k: string) => void;
  /** Se pone en true para dibujar una copia en el portal de impresión */
  printing?: boolean;
  /** Alturas medidas por la copia en pantalla (la de impresión no puede medirse) */
  heights?: number[];
  onHeights?: (h: number[]) => void;
}

const DIM = {
  portrait: { w: 794, h: 1123, body: 1123 - 94 - 94 },
  landscape: { w: 1123, h: 794, body: 794 - 76 - 76 },
};

const noop = () => () => {};
const isClient = () => true;
const isServer = () => false;

/** Lleva el cursor del agente a la franja visible del área de trabajo (como en un editor colaborativo) */
function keepInView(el: HTMLElement) {
  const box = document.getElementById("main-scroll");
  if (!box) return;
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const top = b.top + b.height * 0.08;
  const bottom = b.top + b.height * 0.85;
  if (r.top >= top && r.bottom <= bottom) return;
  box.scrollBy({ top: r.top - (b.top + b.height * 0.3), behavior: "smooth" });
}

/** Cursor del agente esperando en la próxima sección mientras consulta los datos */
function WaitingCursor({ follow }: { follow?: boolean }) {
  const cursor = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (follow && cursor.current) keepInView(cursor.current);
  }, [follow]);
  return (
    <span ref={cursor} className="agent-cursor waiting" aria-hidden="true" />
  );
}

/** Revela el texto poco a poco cuando la sección se está escribiendo, con el cursor del agente al final */
function TypeText({ text, live, follow }: { text: string; live: boolean; follow?: boolean }) {
  const [shown, setN] = useState(live ? 0 : text.length);
  const [prev, setPrev] = useState(text);
  const cursor = useRef<HTMLSpanElement>(null);
  if (prev !== text) {
    setPrev(text);
    setN(live ? 0 : text.length);
  }
  const n = live ? shown : text.length;
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setN((v) => (v >= text.length ? (clearInterval(id), v) : Math.min(text.length, v + CHARS_PER_TICK))), 16);
    return () => clearInterval(id);
  }, [text, live]);
  // Sigue al cursor: al empezar la sección y cada vez que el texto baja de línea
  const line = Math.floor(n / 90);
  useEffect(() => {
    if (live && follow && cursor.current) keepInView(cursor.current);
  }, [live, follow, line]);
  return (
    <>
      {text.slice(0, n)}
      {live && (
        <span ref={cursor} className="agent-cursor" contentEditable={false} aria-hidden="true" />
      )}
    </>
  );
}

const bound = new WeakMap<DocDef, Map<Block, string>>();
function boundSection(def: DocDef, b: Block) {
  if (!bound.has(def)) bound.set(def, tableSections(def));
  return bound.get(def)!.get(b);
}

type TableBlock = Extract<Block, { t: "table" }>;

function TableView({ b, p, rows, filling = -1, rowRef }: { b: TableBlock; p: SheetProps; rows: string[][]; filling?: number; rowRef?: React.Ref<HTMLTableRowElement> }) {
  return (
    <div>
      {b.caption && <div className="doc-caption">{b.caption}</div>}
      <table className={`doc-table ${b.compactHead ? "compact-head" : ""} ${p.def.id === "plan-capacitacion" ? "italic-head" : ""}`}>
        {b.widths && (
          <colgroup>
            {b.widths.map((w, i) => (
              <col key={i} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr>
            {b.head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} ref={i === filling ? rowRef : undefined} className={i === filling ? "row-filling" : undefined} data-agent-focus={i === filling ? "1" : undefined}>
              {r.map((c, j) => (
                <td key={j} style={b.head.length > 8 && j > 0 ? { textAlign: "center" } : undefined}>
                  {c || "\u00a0"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tabla que el agente llena fila por fila cuando termina de escribir la sección que la precede */
function FillTable({ b, p, animate, delay }: { b: TableBlock; p: SheetProps; animate: boolean; delay: number }) {
  const [n, setN] = useState(animate ? 0 : b.rows.length);
  const row = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    if (!animate) return;
    let id: ReturnType<typeof setInterval> | undefined;
    const t = setTimeout(() => {
      setN(1);
      // Llega a filas + 1 para soltar el resaltado de la última fila
      id = setInterval(() => setN((v) => (v > b.rows.length ? (clearInterval(id), v) : v + 1)), ROW_MS);
    }, delay);
    return () => {
      clearTimeout(t);
      if (id) clearInterval(id);
    };
  }, [animate, delay, b.rows.length]);
  const filling = animate && n > 0 && n <= b.rows.length ? n - 1 : -1;
  useEffect(() => {
    if (filling >= 0 && p.follow && row.current && filling % 4 === 0) keepInView(row.current);
  }, [filling, p.follow]);
  const rows = b.rows.map((r, i) => (i < n ? r : r.map(() => "")));
  return <TableView b={b} p={p} rows={rows} filling={filling} rowRef={row} />;
}

/** Reemplaza los marcadores de la plantilla ({validez} y los [campos] del curso) con los datos de la organización */
export function fillText(text: string, meta: DocMeta, org: Organization) {
  const map: Record<string, string> = {
    "nombre de la organización": org.name,
    "alta dirección": org.roles.topManagement,
    cargo: org.roles.dpo,
    fecha: meta.validUntil,
    nombre: org.people.dpo,
    "nivel de confidencialidad": org.confidentiality,
    versión: meta.version,
  };
  return text.replaceAll("{validez}", meta.validUntil).replace(/\[([^\]]+)\]/g, (m, k: string) => map[k.toLowerCase()] ?? m);
}

function BlockView({ b, p, measuring }: { b: Block; p: SheetProps; measuring?: boolean }) {
  switch (b.t) {
    case "h1":
      return (
        <h2 className="doc-h1">
          <span>{b.n}</span>
          <span>{b.text}</span>
        </h2>
      );
    case "h2":
      return (
        <h3 className="doc-h2">
          <span>{b.n}</span>
          <span>{b.text}</span>
        </h3>
      );
    case "p":
      return <p className="doc-p">{fillText(b.text, p.meta, p.org)}</p>;
    case "ul":
      return (
        <ul className="doc-ul">
          {b.items.map((it, i) => (
            <li key={i}>{fillText(it, p.meta, p.org)}</li>
          ))}
        </ul>
      );
    case "agent": {
      const text = p.sections[b.id];
      const live = !measuring && p.activeSection === b.id;
      if (!text)
        return (
          <p className={`doc-p doc-pending ${live ? "doc-agent live" : ""}`} title={live ? "Agente PIMS está consultando los datos" : undefined}>
            {live && <WaitingCursor follow={p.follow} />}[{b.hint}: lo redacta el Agente de Indicadores con datos del PIMS]
          </p>
        );
      const editable = !measuring && p.editable && !live;
      return (
        <p
          className={`doc-p doc-agent ${live ? "live" : ""}`}
          title={live ? "Agente PIMS está escribiendo" : undefined}
          contentEditable={editable}
          suppressContentEditableWarning
          onBlur={editable ? (e) => p.onEditSection?.(b.id, e.currentTarget.innerText.trim()) : undefined}
        >
          {measuring || p.printing ? text : <TypeText key={text} text={text} live={live} follow={p.follow} />}
          {!live && !p.printing && b.evidence?.length ? (
            <span className="no-print" contentEditable={false}>
              {" "}
              {b.evidence.map((ev) => (
                <button
                  key={ev.k}
                  onClick={() => p.onEvidence?.(ev.k)}
                  title="Ver de dónde sale este dato"
                  className="mx-0.5 inline-flex items-center gap-1 rounded border border-[#2754c5]/25 bg-[#eef2fc] px-1.5 align-[1px] font-mono text-[10.5px] leading-[16px] text-[#2754c5] hover:bg-[#dfe7fa]"
                >
                  <Database size={10} />
                  {ev.label}
                </button>
              ))}
            </span>
          ) : null}
        </p>
      );
    }
    case "table": {
      const after = boundSection(p.def, b);
      const text = after ? p.sections[after] : undefined;
      // Tabla con datos que todavía no le toca: se ve como en la plantilla, con las filas vacías
      if (after && !text && !measuring && !p.printing) return <TableView b={b} p={p} rows={b.rows.map((r) => r.map(() => ""))} />;
      const animate = !!after && !measuring && !p.printing && p.activeSection === after;
      return <FillTable key={animate ? `vivo-${text?.length}` : "fija"} b={b} p={p} animate={animate} delay={text ? typingMs(text) + 450 : 0} />;
    }
    case "form":
      return (
        <table className="doc-form">
          <colgroup>
            <col style={{ width: "35%" }} />
            <col style={{ width: "33%" }} />
            <col style={{ width: "32%" }} />
          </colgroup>
          <tbody>
            {b.rows.map((row, i) => (
              <tr key={i}>
                {row.map((c, j) => (
                  <td key={j} colSpan={c.span} style={{ height: c.minH }}>
                    <span className="lbl">{c.label}</span>
                    {c.value ? <span className="val">{c.value}</span> : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "signature":
      return (
        <div className="pt-4" style={{ fontSize: 13.3 }}>
          <div>{b.role}</div>
          <div>{b.name}</div>
          <div style={{ marginTop: 44, width: 250, borderTop: "1px solid #000" }} />
          <div className="doc-placeholder">[firma]</div>
        </div>
      );
    case "pagebreak":
      return null;
  }
}

function Header({ org }: { org: Organization }) {
  return (
    <div className="sheet-head">
      <span>{org.name}</span>
      <span>{org.confidentiality}</span>
    </div>
  );
}

function Footer({ def, meta, n, total }: { def: DocDef; meta: DocMeta; n: number; total: number }) {
  return (
    <div className="sheet-foot">
      <span style={{ maxWidth: "38%" }}>{def.footerTitle ?? def.title}</span>
      <span>
        ver. {meta.version} del {meta.date || "[fecha]"}
      </span>
      <span>
        Página <b>{n}</b> de <b>{total}</b>
      </span>
    </div>
  );
}

export function Cover({ def, meta, org }: { def: DocDef; meta: DocMeta; org: Organization }) {
  return (
    <div className="sheet-body" style={{ top: org.logo ? 190 : 250 }}>
      <div className="text-center" style={{ fontSize: 12 }}>
        {org.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={org.logo} alt={`Logo de ${org.shortName}`} style={{ maxHeight: 140, maxWidth: 320, margin: "0 auto 14px", objectFit: "contain" }} />
        ) : (
          <div className="doc-placeholder" style={{ marginBottom: 12 }}>
            [logo de la organización]
          </div>
        )}
        <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.35 }}>
          {nameLines(org.name).map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
      </div>
      <h1 className="text-center" style={{ fontSize: 18.7, fontWeight: 700, margin: "64px 0 26px", textTransform: "uppercase" }}>
        {def.title}
      </h1>
      <table className="doc-control">
        <tbody>
          {[
            ["Código", meta.code],
            ["Versión:", meta.version],
            ["Fecha de la versión:", meta.date],
            ["Creado por:", meta.createdBy],
            ["Aprobado por:", meta.approvedBy],
            ["Nivel de confidencialidad:", org.confidentiality],
          ].map(([k, v]) => (
            // Alto de fila como en Plantilla_en_blanco.docx (estilo en línea: no depende de recargar el CSS)
            <tr key={k}>
              <td style={{ height: 35, padding: "5px 6px" }}>{k}</td>
              <td style={{ height: 35, padding: "5px 6px" }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HistoryAndToc({ meta, toc }: { meta: DocMeta; toc: { n: string; text: string; page: number; level: number }[] }) {
  const rows = [...meta.history, ...Array.from({ length: Math.max(0, 7 - meta.history.length) }, () => null)];
  return (
    <div className="sheet-body">
      <h2 style={{ fontSize: 17.3, fontWeight: 700, margin: "0 0 12px" }}>Historial de modificaciones</h2>
      <table className="doc-table" style={{ fontSize: 12 }}>
        <colgroup>
          <col style={{ width: "15%" }} />
          <col style={{ width: "11%" }} />
          <col style={{ width: "22%" }} />
          <col style={{ width: "52%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={{ background: "none", height: 34 }}>Fecha</th>
            <th style={{ background: "none" }}>Versión</th>
            <th style={{ background: "none" }}>Creado por</th>
            <th style={{ background: "none" }}>Descripción de la modificación</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((h, i) => (
            <tr key={i} style={{ height: 27 }}>
              <td>{h?.date ?? " "}</td>
              <td>{h?.version ?? ""}</td>
              <td>{h?.author ?? ""}</td>
              <td>{h?.description ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 style={{ fontSize: 17.3, fontWeight: 700, margin: "44px 0 12px" }}>Tabla de contenido</h2>
      <div>
        {toc.map((t) => (
          <div key={t.n + t.text} className="doc-toc-row" style={{ paddingLeft: t.level === 2 ? 22 : 0, fontWeight: t.level === 1 ? 700 : 400 }}>
            <span>
              {t.n} {t.text}
            </span>
            <span className="dots" />
            <span>{t.page}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Reparte los bloques en hojas. Los títulos no quedan solos al final de una hoja. */
function paginate(blocks: Block[], heights: number[], capacity: number, firstCapacity: number): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  let cap = firstCapacity;
  blocks.forEach((b, i) => {
    const h = heights[i] ?? 0;
    const isHeading = b.t === "h1" || b.t === "h2";
    const nextH = isHeading ? (heights[i + 1] ?? 0) : 0;
    const cur = pages[pages.length - 1];
    const needsBreak = b.t === "pagebreak" || (cur.length > 0 && used + h + Math.min(nextH, 120) > cap);
    if (needsBreak) {
      pages.push([]);
      used = 0;
      cap = capacity;
    }
    if (b.t !== "pagebreak") {
      pages[pages.length - 1].push(i);
      used += h;
    }
  });
  return pages.filter((p, i) => p.length > 0 || i === 0);
}

export function DocumentSheet(p: SheetProps) {
  const { def, meta, org } = p;
  const dim = DIM[def.orientation];
  const measureRef = useRef<HTMLDivElement>(null);
  const [ownHeights, setHeights] = useState<number[]>([]);
  const heights = p.heights ?? ownHeights;
  const mounted = useSyncExternalStore(noop, isClient, isServer);
  const { onHeights } = p;
  useEffect(() => {
    if (!p.printing) onHeights?.(ownHeights);
  }, [ownHeights, onHeights, p.printing]);

  // Bloques del cuerpo; sin portada, el título interno va primero
  const blocks = useMemo<Block[]>(() => def.body, [def]);

  const measure = useCallback(() => {
    const el = measureRef.current;
    if (!el) return;
    const hs = Array.from(el.children).map((c) => (c as HTMLElement).offsetHeight);
    setHeights((old) => (old.length === hs.length && old.every((v, i) => v === hs[i]) ? old : hs));
  }, []);

  useLayoutEffect(measure, [measure, p.sections, def, org, mounted]);
  useEffect(() => {
    document.fonts?.ready.then(measure);
  }, [measure]);

  const headingH = def.heading ? 46 : 0;
  const pages = useMemo(() => paginate(blocks, heights, dim.body, dim.body - headingH), [blocks, heights, dim.body, headingH]);
  const offset = def.frontMatter ? 2 : 0;
  const total = pages.length + offset;

  const toc = useMemo(() => {
    const out: { n: string; text: string; page: number; level: number }[] = [];
    pages.forEach((idxs, pi) =>
      idxs.forEach((i) => {
        const b = blocks[i];
        if (b.t === "h1" || b.t === "h2") out.push({ n: b.n, text: b.text, page: pi + 1 + offset, level: b.t === "h1" ? 1 : 2 });
      }),
    );
    return out;
  }, [pages, blocks, offset]);

  const land = def.orientation === "landscape" ? "land" : "";
  const contentW = def.orientation === "landscape" ? dim.w - 152 : dim.w - 170;

  return (
    <>
      {/* Medidor invisible con el ancho real del cuerpo */}
      {!p.printing &&
        mounted &&
        createPortal(
          <div aria-hidden className="sheet-page" style={{ visibility: "hidden", position: "fixed", left: -20000, top: 0, height: "auto", pointerEvents: "none" }}>
            <div ref={measureRef} style={{ width: contentW }}>
              {blocks.map((b, i) => (
                <div key={i} className="doc-block">
                  <BlockView b={b} p={p} measuring />
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}

      {def.frontMatter && (
        <>
          <article className={`sheet-page ${land}`} aria-label="Portada">
            <Cover def={def} meta={meta} org={org} />
          </article>
          <article className={`sheet-page ${land}`} aria-label="Página 2">
            <Header org={org} />
            <HistoryAndToc meta={meta} toc={toc} />
            <Footer def={def} meta={meta} n={2} total={total} />
          </article>
        </>
      )}

      {pages.map((idxs, pi) => (
        <article key={pi} className={`sheet-page ${land}`} aria-label={`Página ${pi + 1 + offset}`}>
          <Header org={org} />
          <div className="sheet-body">
            {pi === 0 && def.heading && <h1 style={{ fontSize: 17.3, fontWeight: 700, margin: "0 0 18px", height: 28 }}>{def.heading}</h1>}
            {idxs.map((i) => (
              <div key={i} className="doc-block">
                <BlockView b={blocks[i]} p={p} />
              </div>
            ))}
          </div>
          <Footer def={def} meta={meta} n={pi + 1 + offset} total={total} />
        </article>
      ))}
    </>
  );
}

/** Hojas con zoom para que entren en el ancho disponible, más una copia para imprimir a PDF */
export function DocumentPages(props: SheetProps & { printKey?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const pageW = props.def.orientation === "landscape" ? 1123 : 794;

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setZoom(Math.min(1, (el.clientWidth - 8) / pageW)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageW]);

  const mounted = useSyncExternalStore(noop, isClient, isServer);
  const [heights, setHeights] = useState<number[]>([]);

  return (
    <div ref={wrap} className="w-full">
      <div className="mx-auto flex flex-col items-center gap-6" style={{ zoom }}>
        <DocumentSheet {...props} onHeights={setHeights} />
      </div>
      {mounted &&
        createPortal(
          <div className="print-portal">
            <DocumentSheet {...props} printing editable={false} activeSection={null} heights={heights} />
          </div>,
          document.body,
        )}
    </div>
  );
}
