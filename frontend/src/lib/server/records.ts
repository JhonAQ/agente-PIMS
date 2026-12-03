import "server-only";
import { INITIAL_ACTIONS, INITIAL_LOG, type CorrectiveAction, type LogEntry } from "@/lib/agent/demoData";
import { appGet, appRun, logEvent } from "./app";
import type { HistoryEntry } from "@/lib/docs/types";

// Registros propios del agente en el esquema app: medidas correctivas, documentos y bitácora.

type ActionRow = { id: string; kpi_key: string; estado: CorrectiveAction["status"]; datos: Omit<CorrectiveAction, "id" | "kpi" | "status"> };

async function ensureSeeded() {
  const rows = await appGet<{ n: string }>("SELECT count(*)::text n FROM app.medida_correctiva");
  if (rows && rows[0].n === "0") {
    for (const a of INITIAL_ACTIONS) {
      const { id, kpi, status, ...datos } = a;
      await appRun("INSERT INTO app.medida_correctiva (id, kpi_key, estado, datos) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING", [id, kpi, status, JSON.stringify(datos)]);
    }
  }
}

export async function listActions(): Promise<{ source: "pims" | "demo"; actions: CorrectiveAction[] }> {
  await ensureSeeded();
  const rows = await appGet<ActionRow>("SELECT id, kpi_key, estado, datos FROM app.medida_correctiva ORDER BY id DESC");
  if (!rows) return { source: "demo", actions: INITIAL_ACTIONS };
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
  const next = `MC-2026-${String(Number(max?.[0]?.n ?? 17) + 1).padStart(3, "0")}`;
  const created = new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const action: CorrectiveAction = { ...a, id: next, status: "propuesta", created };
  const { id, kpi, status, ...datos } = action;
  const ok = await appRun("INSERT INTO app.medida_correctiva (id, kpi_key, estado, datos) VALUES ($1, $2, $3, $4)", [id, kpi, status, JSON.stringify(datos)]);
  if (ok) await logEvent(`Propuso la medida correctiva ${id}: ${a.title}`, "Agente · espera aprobación");
  return ok ? action : null;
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

export async function listLog(): Promise<LogEntry[]> {
  const rows = await appGet<{ cuando: Date; que: string; quien: string }>("SELECT cuando, que, quien FROM app.bitacora ORDER BY cuando DESC LIMIT 60");
  const fmt = (d: Date) =>
    new Date(d).toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Lima" }).replace(",", "");
  return [...(rows ?? []).map((r) => ({ when: fmt(r.cuando), what: r.que, who: r.quien })), ...INITIAL_LOG];
}
