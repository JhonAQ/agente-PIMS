import { listLog } from "@/lib/server/records";

export async function GET() {
  return Response.json({ log: await listLog() });
}
