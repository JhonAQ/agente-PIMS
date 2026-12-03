import { getKpis } from "@/lib/server/indicadores";

export async function GET(req: Request) {
  const force = new URL(req.url).searchParams.has("refrescar");
  return Response.json(await getKpis(force));
}
