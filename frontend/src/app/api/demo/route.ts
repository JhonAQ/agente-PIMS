import { appRun, logEvent } from "@/lib/server/app";

// Reinicia la demostración: lo mismo que db/reset_demo.sql. Solo si DEMO_RESET=true en .env.local.
// No toca los datos del PIMS (esquema demo) salvo la foto del mes en curso, ni la organización.
const enabled = () => process.env.DEMO_RESET === "true";

export async function GET() {
  return Response.json({ enabled: enabled() });
}

export async function POST(req: Request) {
  if (!enabled()) return Response.json({ ok: false, error: "Reinicio deshabilitado" }, { status: 403 });
  const { who } = (await req.json().catch(() => ({}))) as { who?: string };
  const ok = await appRun(`BEGIN;
    DELETE FROM app.medida_correctiva WHERE id LIKE 'MC-2026-%';
    DELETE FROM app.documento;
    DELETE FROM app.bitacora;
    DELETE FROM app.plantilla WHERE origen = 'subida';
    DELETE FROM demo.core_dashboardsnapshot WHERE month >= date_trunc('month', now())::date;
    COMMIT;`);
  if (ok) await logEvent("Demostración reiniciada a su estado inicial", who ?? "DPO");
  return Response.json({ ok });
}
