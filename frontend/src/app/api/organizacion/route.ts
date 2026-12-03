import { appGet, appRun, logEvent } from "@/lib/server/app";
import type { Organization } from "@/lib/docs/types";

export async function GET() {
  const rows = await appGet<{ datos: Organization; logo: string | null }>("SELECT datos, logo FROM app.organizacion WHERE id = 1");
  if (rows === null) return Response.json({ source: "local", org: null });
  const r = rows[0];
  return Response.json({ source: "pims", org: r ? { ...r.datos, logo: r.logo ?? "" } : null });
}

export async function PUT(req: Request) {
  const org = (await req.json()) as Organization;
  if (!org?.name || typeof org.name !== "string") return Response.json({ ok: false, error: "Falta el nombre de la organización" }, { status: 400 });
  if (org.logo && (!/^data:image\/(png|jpeg);base64,/.test(org.logo) || org.logo.length > 600_000)) return Response.json({ ok: false, error: "El logo debe ser PNG o JPG de menos de 400 KB" }, { status: 400 });
  const { logo, ...datos } = org;
  const ok = await appRun(
    `INSERT INTO app.organizacion (id, datos, logo, actualizado_en, actualizado_por) VALUES (1, $1, $2, now(), $3)
     ON CONFLICT (id) DO UPDATE SET datos = EXCLUDED.datos, logo = EXCLUDED.logo, actualizado_en = now(), actualizado_por = EXCLUDED.actualizado_por`,
    [JSON.stringify(datos), logo || null, org.people?.dpo ?? "DPO"],
  );
  if (ok) await logEvent("Actualizó los datos de la organización usados en las plantillas", `${org.people?.dpo ?? "DPO"} · DPO`);
  return Response.json({ ok, source: ok ? "pims" : "local" });
}
