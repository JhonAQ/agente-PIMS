import "server-only";
import { INITIAL_ACTIONS, INITIAL_LOG, type CorrectiveAction, type LogEntry } from "@/lib/agent/demoData";
import { appGet, appRun, logEvent } from "./app";
import type { DocDef, HistoryEntry } from "@/lib/docs/types";

// Registros propios del agente en el esquema app: medidas correctivas, documentos y bitácora.

type ActionRow = { id: string; kpi_key: string; estado: CorrectiveAction["status"]; datos: Omit<CorrectiveAction, "id" | "kpi" | "status"> };

async function ensureSeeded() {
  // Solo cuenta las de 2026: las de 2024 y 2025 son historia (db/seed_historia.sql) y el reinicio no las borra
  const rows = await appGet<{ n: string }>("SELECT count(*)::text n FROM app.medida_correctiva WHERE id LIKE 'MC-2026-%'");
  if (rows && rows[0].n === "0") {
    // Solo las medidas de meses anteriores (cerrada y en curso). Las propuestas de este mes las crea «Analizar el mes».
    for (const a of INITIAL_ACTIONS.filter((x) => x.status !== "propuesta")) {
      const { id, kpi, status, ...datos } = a;
      await appRun("INSERT INTO app.medida_correctiva (id, kpi_key, estado, datos) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", [id, kpi, status, JSON.stringify(datos)]);
    }
  }
}

export async function listActions(): Promise<{ source: "pims" | "demo"; actions: CorrectiveAction[] }> {
  await ensureSeeded();
  const rows = await appGet<ActionRow>("SELECT id, kpi_key, estado, datos FROM app.medida_correctiva ORDER BY id DESC");
  if (!rows) return { source: "demo", actions: INITIAL_ACTIONS.filter((x) => x.status !== "propuesta") };
  return { source: "pims", actions: rows.map((r) => ({ ...r.datos, id: r.id, kpi: r.kpi_key, status: r.estado }) as CorrectiveAction) };
}

export async function decideAction(id: string, approve: boolean, who: string): Promise<boolean> {
  await ensureSeeded();
  const ok = await appRun("UPDATE app.medida_correctiva SET estado = $2, decidido_por = $3, decidido_en = now() WHERE id = $1 AND estado = 'propuesta'", [id, approve ? "en_curso" : "rechazada", who]);
  if (ok) await logEvent(`${approve ? "Aprobó" : "Rechazó"} la medida correctiva ${id}`, who);
  return ok;
}

/** Crea una medida propuesta por el agente (queda pendiente de aprobación humana) */
export async function proposeAction(a: Omit<CorrectiveAction, "id" | "status" | "created">): Promise<CorrectiveAction | null> {
  await ensureSeeded();
  const existing = (await listActions()).actions.find((x) => x.kpi === a.kpi && (x.status === "propuesta" || x.status === "en_curso"));
  if (existing) return existing;
  const max = await appGet<{ n: string | null }>("SELECT max(substring(id from 'MC-2026-(\\d+)')::int)::text n FROM app.medida_correctiva");
  const next = `MC-2026-${String(Math.max(Number(max?.[0]?.n ?? 0), 17) + 1).padStart(3, "0")}`;
  const created = new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const action: CorrectiveAction = { ...a, id: next, status: "propuesta", created };
  const { id, kpi, status, ...datos } = action;
  const ok = await appRun("INSERT INTO app.medida_correctiva (id, kpi_key, estado, datos) VALUES ($1, $2, $3, $4)", [id, kpi, status, JSON.stringify(datos)]);
  if (ok) await logEvent(`Propuso la medida correctiva ${id}: ${a.title}`, "Agente · espera aprobación");
  return ok ? action : null;
}

/** Registra una propuesta ya definida (análisis mensual de la demostración). Devuelve null si ya existía. */
export async function proposeFixed(a: CorrectiveAction): Promise<CorrectiveAction | null> {
  await ensureSeeded();
  const created = new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Lima" });
  const action: CorrectiveAction = { ...a, status: "propuesta", created };
  const { id, kpi, status, ...datos } = action;
  const rows = await appGet<{ id: string }>("INSERT INTO app.medida_correctiva (id, kpi_key, estado, datos) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id", [id, kpi, status, JSON.stringify(datos)]);
  if (!rows?.length) return null;
  await logEvent(`Propuso la medida correctiva ${id}: ${a.title}`, "Agente · espera aprobación");
  return action;
}

export interface DocRow {
  id: string;
  estado: "vacio" | "borrador" | "publicado";
  secciones: Record<string, string>;
  historial: HistoryEntry[];
}

export async function listDocs(): Promise<DocRow[] | null> {
  return appGet<DocRow>("SELECT id, estado, secciones, historial FROM app.documento");
}

export async function saveDoc(d: DocRow): Promise<boolean> {
  return appRun(
    `INSERT INTO app.documento (id, estado, secciones, historial, actualizado_en) VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (id) DO UPDATE SET estado = EXCLUDED.estado, secciones = EXCLUDED.secciones, historial = EXCLUDED.historial, actualizado_en = now()`,
    [d.id, d.estado, JSON.stringify(d.secciones), JSON.stringify(d.historial)],
  );
}

export interface TemplateRow {
  id: string;
  nombre: string;
  archivo: string | null;
  definicion: DocDef;
  creado_en: string;
}

export async function listTemplates(): Promise<TemplateRow[]> {
  return (await appGet<TemplateRow>("SELECT id, nombre, archivo, definicion, creado_en::text FROM app.plantilla WHERE origen = 'subida' ORDER BY creado_en DESC")) ?? [];
}

export async function getTemplate(id: string): Promise<DocDef | null> {
  const r = await appGet<{ definicion: DocDef }>("SELECT definicion FROM app.plantilla WHERE id = $1", [id]);
  return r?.[0]?.definicion ?? null;
}

export async function saveTemplate(def: DocDef, who: string): Promise<boolean> {
  const ok = await appRun(
    `INSERT INTO app.plantilla (id, nombre, clausula, origen, archivo, definicion) VALUES ($1, $2, $3, 'subida', $4, $5)
     ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre, archivo = EXCLUDED.archivo, definicion = EXCLUDED.definicion, creado_en = now()`,
    [def.id, def.title, def.clause || null, def.template, JSON.stringify(def)],
  );
  if (ok) await logEvent(`Subió la plantilla «${def.title}» (${def.template}); el agente puede redactar ${def.agentSections.length} secciones`, who);
  return ok;
}

export async function deleteTemplate(id: string, who: string): Promise<boolean> {
  const r = await appGet<{ nombre: string }>("DELETE FROM app.plantilla WHERE id = $1 AND origen = 'subida' RETURNING nombre", [id]);
  if (r?.length) {
    await appRun("DELETE FROM app.documento WHERE id = $1", [id]);
    await logEvent(`Quitó la plantilla «${r[0].nombre}»`, who);
  }
  return !!r?.length;
}

export async function listLog(): Promise<LogEntry[]> {
  const rows = await appGet<{ cuando: Date; que: string; quien: string }>("SELECT cuando, que, quien FROM app.bitacora ORDER BY cuando DESC LIMIT 60");
  const fmt = (d: Date) =>
    new Date(d).toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Lima" }).replace(",", "");
  return [...(rows ?? []).map((r) => ({ when: fmt(r.cuando), what: r.que, who: r.quien })), ...INITIAL_LOG];
}
