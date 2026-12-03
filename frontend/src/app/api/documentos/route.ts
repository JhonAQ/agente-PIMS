import { listDocs, saveDoc, type DocRow } from "@/lib/server/records";
import { logEvent } from "@/lib/server/app";

export async function GET() {
  const docs = await listDocs();
  return Response.json({ source: docs ? "pims" : "local", docs: docs ?? [] });
}

export async function PUT(req: Request) {
  const d = (await req.json()) as DocRow & { evento?: string; quien?: string };
  if (!d?.id || !["vacio", "borrador", "publicado"].includes(d.estado)) return Response.json({ ok: false }, { status: 400 });
  const ok = await saveDoc({ id: d.id, estado: d.estado, secciones: d.secciones ?? {}, historial: d.historial ?? [] });
  if (ok && d.evento) await logEvent(d.evento, d.quien ?? "DPO");
  return Response.json({ ok });
}
