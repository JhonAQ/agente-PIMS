import { getKpis } from "@/lib/server/indicadores";
import { appGet, appRun, logEvent } from "@/lib/server/app";

/** Guarda la foto mensual de los 20 indicadores en demo.core_dashboardsnapshot (requiere confirmación en la interfaz) */
export async function POST(req: Request) {
  const { who } = (await req.json().catch(() => ({}))) as { who?: string };
  const d = await getKpis(true);
  if (d.source !== "pims") return Response.json({ ok: false, error: "Sin conexión a la base del PIMS" });
  const exists = await appGet<{ n: string }>("SELECT count(*)::text n FROM demo.core_dashboardsnapshot WHERE month = date_trunc('month', now())::date");
  if (exists && exists[0].n !== "0") return Response.json({ ok: true, already: true });
  const values = d.kpis.map((k) => [k.key, k.history[k.history.length - 1]] as const);
  const ok = await appRun(
    `INSERT INTO demo.core_dashboardsnapshot (month, kpi_key, value, has_data, captured_at)
     SELECT date_trunc('month', now())::date, k, v, v IS NOT NULL, now() FROM unnest($1::text[], $2::numeric[]) AS t(k, v)`,
    [values.map((v) => v[0]), values.map((v) => (Number.isFinite(v[1]) ? v[1] : null))],
  );
  if (ok) await logEvent("Guardó la foto mensual de los 20 indicadores en core_dashboardsnapshot", who ?? "DPO");
  return Response.json({ ok });
}
