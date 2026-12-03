import { decideAction, listActions } from "@/lib/server/records";

export async function GET() {
  return Response.json(await listActions());
}

/** Aprobar o rechazar una medida propuesta: la única forma de que una propuesta del agente se registre */
export async function POST(req: Request) {
  const { id, approve, who } = (await req.json()) as { id: string; approve: boolean; who?: string };
  if (!/^MC-\d{4}-\d{3}$/.test(id ?? "")) return Response.json({ ok: false, error: "Código de medida inválido" }, { status: 400 });
  const ok = await decideAction(id, !!approve, who ?? "DPO");
  return Response.json({ ok });
}
