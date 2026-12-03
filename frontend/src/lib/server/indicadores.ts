import "server-only";
import { KPIS, type KpiWithHistory } from "@/lib/indicadores/catalog";
import { allKpisQuery, KPI_SQL } from "@/lib/indicadores/sql";
import { hasDb, q, timed } from "./db";

export interface KpiPayload {
  source: "pims" | "demo";
  kpis: KpiWithHistory[];
  months: string[];
  ms?: number;
  computedAt: string;
  error?: string;
}

const MONTH_ABBR = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

let cache: { at: number; data: KpiPayload } | null = null;

/** Los 20 indicadores: valor actual en vivo + historial de las fotos mensuales + metas de core_dashboardtarget */
export async function getKpis(force = false): Promise<KpiPayload> {
  if (!force && cache && Date.now() - cache.at < 30_000) return cache.data;
  const demo: KpiPayload = { source: "demo", kpis: KPIS, months: ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"], computedAt: new Date().toISOString() };
  if (!hasDb()) return demo;
  try {
    const [{ rows: [live], ms }, targets, snaps] = await Promise.all([
      timed<Record<string, string | null>>(allKpisQuery()),
      q<{ kpi_key: string; target_value: string; warning_value: string }>("SELECT kpi_key, target_value, warning_value FROM demo.core_dashboardtarget WHERE NOT is_deleted AND is_enabled"),
      q<{ month: Date; kpi_key: string; value: string }>(
        "SELECT month, kpi_key, value FROM demo.core_dashboardsnapshot WHERE has_data AND month >= date_trunc('month', now()) - interval '5 months' AND month < date_trunc('month', now()) ORDER BY month",
      ),
    ]);
    const months = [...new Set(snaps.map((s) => new Date(s.month).toISOString().slice(0, 7)))].sort();
    const kpis = KPIS.map((k) => {
      const t = targets.find((x) => x.kpi_key === k.key);
      const hist = months.map((m) => Number(snaps.find((s) => s.kpi_key === k.key && new Date(s.month).toISOString().startsWith(m))?.value ?? NaN));
      const v = live[k.key];
      return {
        ...k,
        target: t ? Number(t.target_value) : k.target,
        warning: t ? Number(t.warning_value) : k.warning,
        history: [...hist, v === null ? NaN : Number(v)],
      };
    });
    const now = new Date();
    const labels = [...months.map((m) => MONTH_ABBR[Number(m.slice(5, 7)) - 1]), MONTH_ABBR[now.getMonth()]];
    const data: KpiPayload = { source: "pims", kpis, months: labels, ms, computedAt: now.toISOString() };
    cache = { at: Date.now(), data };
    return data;
  } catch (e) {
    return { ...demo, error: (e as Error).message };
  }
}

export const kpiExplain = (key: string) => KPI_SQL[key];
