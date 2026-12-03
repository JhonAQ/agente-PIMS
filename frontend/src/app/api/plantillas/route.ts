import { parseDocx } from "@/lib/server/parseDocx";
import { deleteTemplate, listTemplates, saveTemplate } from "@/lib/server/records";
import type { DocDef } from "@/lib/docs/types";

export async function GET() {
  return Response.json({ templates: await listTemplates() });
}

/** Paso 1: lee el .docx y devuelve la recreación para la vista previa. No guarda nada ni conserva el archivo. */
export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("archivo");
  if (!(file instanceof File)) return Response.json({ error: "Falta el archivo" }, { status: 400 });
  if (!/\.docx$/i.test(file.name)) return Response.json({ error: "Solo se aceptan documentos de Word (.docx)" }, { status: 400 });
  if (file.size > 8_000_000) return Response.json({ error: "El archivo pesa más de 8 MB" }, { status: 400 });
  try {
    return Response.json(await parseDocx(await file.arrayBuffer(), file.name));
  } catch (e) {
    return Response.json({ error: (e as Error).message || "No se pudo leer el documento" }, { status: 422 });
  }
}

/** Paso 2: el usuario confirmó la vista previa; se guarda la definición en app.plantilla */
export async function PUT(req: Request) {
  const { def, who } = (await req.json()) as { def: DocDef; who?: string };
  if (!def?.id?.startsWith("tpl:") || !Array.isArray(def.body)) return Response.json({ ok: false }, { status: 400 });
  return Response.json({ ok: await saveTemplate(def, who ?? "DPO") });
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const who = new URL(req.url).searchParams.get("quien") ?? "DPO";
  if (!id.startsWith("tpl:")) return Response.json({ ok: false }, { status: 400 });
  return Response.json({ ok: await deleteTemplate(id, who) });
}
