import type { DocDef, DocMeta, HistoryEntry, Organization } from "./types";

const SEQ: Record<string, string> = { RD: "12", POL: "01", PLC: "01" };

export function docCode(def: DocDef, org: Organization, year = 2026): string {
  const n = def.kind === "MC" ? def.id.split("-").pop() ?? "01" : SEQ[def.kind] ?? "01";
  return (org.codePattern || "{tipo}-{año}-{n}").replaceAll("{tipo}", def.kind).replaceAll("{año}", String(year)).replaceAll("{n}", n);
}

export function buildMeta(def: DocDef, org: Organization, history: HistoryEntry[], status: "vacio" | "borrador" | "publicado"): DocMeta {
  const last = history[history.length - 1];
  const published = status === "publicado";
  return {
    code: docCode(def, org),
    version: last ? last.version : "0.1",
    date: last ? last.date : "",
    createdBy: "Agente de Indicadores",
    approvedBy: published ? `${org.people.dpo} (${org.roles.dpo})` : "Pendiente de aprobación",
    validUntil: "31/12/2027",
    owner: org.roles.dpo,
    history,
  };
}
