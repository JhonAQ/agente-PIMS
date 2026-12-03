import type { Block, DocDef } from "./types";

// Ritmo del llenado en vivo, compartido por el servidor (cuánto espera entre secciones) y la interfaz
// (cuánto tarda en escribir el texto y en llenar las filas de la tabla que sigue a la sección).
export const CHARS_PER_TICK = 4; // caracteres por cuadro de 16 ms
export const ROW_MS = 120; // una fila de tabla
export const typingMs = (text: string) => Math.ceil(text.length / CHARS_PER_TICK) * 16;

/**
 * Tablas con datos que llena el agente: cada una queda vinculada a la sección redactada por el agente que la
 * precede, y se llena en vivo cuando esa sección termina de escribirse. Las plantillas subidas no se tocan:
 * sus tablas son parte de la plantilla.
 */
export function tableSections(def: DocDef): Map<Block, string> {
  const out = new Map<Block, string>();
  if (def.id.startsWith("tpl:")) return out;
  let last: string | null = null;
  for (const b of def.body) {
    if (b.t === "agent") last = b.id;
    else if (b.t === "table" && last && b.rows.some((r) => r.some(Boolean))) out.set(b, last);
  }
  return out;
}

/** Filas que se llenan después de cada sección (para que el servidor espere a que termine la animación) */
export function rowsAfter(def: DocDef): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [b, id] of tableSections(def)) if (b.t === "table") out[id] = (out[id] ?? 0) + b.rows.length;
  return out;
}

/** Tiempo que tarda en verse terminada una sección: escribir su texto y llenar sus tablas */
export const sectionMs = (text: string, rows = 0) => typingMs(text) + (rows ? 450 + rows * ROW_MS : 0) + 350;
