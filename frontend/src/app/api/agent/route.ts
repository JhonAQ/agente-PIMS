import { runAgent, type AgentRequest } from "@/lib/server/agent/run";
import type { AgentEvent } from "@/lib/agent/events";

export const maxDuration = 300; // el informe completo tarda unos 2 minutos

// Transmite la ejecución del agente como Server-Sent Events con el contrato de lib/agent/events.ts
export async function POST(req: Request) {
  const body = (await req.json()) as AgentRequest;
  if (!body?.prompt || typeof body.prompt !== "string" || body.prompt.length > 4000) return Response.json({ error: "Pregunta vacía o demasiado larga" }, { status: 400 });
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (ev: AgentEvent) => {
        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(ev)}\n\n`));
        } catch {}
      };
      try {
        await runAgent(body, emit, req.signal);
      } finally {
        emit({ type: "done" });
        try {
          controller.close();
        } catch {}
      }
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
