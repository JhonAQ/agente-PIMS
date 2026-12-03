import type { DocDef, DocMeta, HistoryEntry, Organization } from "./types";

const SEQ: Record<string, string> = { RD: "12", POL: "01", PLC: "01" };

export function docCode(def: DocDef, org: Organization, year = 2026): string {
  const n = def.kind === "MC" ? def.id.split("-").pop() ?? "01" : SEQ[def.kind] ?? "01";
  return (org.codePattern || "{tipo}-{año}-{n}").replaceAll("{tipo}", def.kind).replaceAll("{año}", String(year)).replaceAll("{n}", n);
}

/** Parte el nombre de la organización en dos líneas parecidas (corta en el espacio más cercano a la mitad) */
export function nameLines(name: string): string[] {
  const words = name.trim().split(/\s+/);
  if (words.length < 3) return [name];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

export function buildMeta(def: DocDef, org: Organization, history: HistoryEntry[], status: "vacio" | "borrador" | "publicado"): DocMeta {
  const last = history[history.length - 1];
  const published = status === "publicado";
  return {
    code: docCode(def, org),
    version: last ? last.version : "0.1",
    date: last ? last.date : new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Lima" }),
    createdBy: "Agente de Indicadores",
    approvedBy: published ? `${org.people.dpo} (${org.roles.dpo})` : "Pendiente de aprobación",
    validUntil: "31/12/2027",
    owner: org.roles.dpo,
    history,
  };
}
