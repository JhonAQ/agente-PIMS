import "server-only";
import type { AgentEvent } from "@/lib/agent/events";
import { INITIAL_ACTIONS } from "@/lib/agent/demoData";
import { argSummary, runTool, toolKind } from "./tools";
import { logEvent } from "@/lib/server/app";
import { proposeFixed } from "@/lib/server/records";

// «Analizar el mes»: revisión mensual del agente. Las consultas son reales (indicadores, desgloses y medidas
// desde la base del PIMS); las medidas que propone están definidas para la base de demostración de la UNSA,
// para que la historia de la presentación sea siempre la misma.

const wait = (ms: number, signal?: AbortSignal) => new Promise<void>((r) => (signal?.aborted ? r() : setTimeout(r, ms)));

export async function runAnalysis(emit: (ev: AgentEvent) => void, signal?: AbortSignal) {
  let seq = 0;
  const tool = async (name: string, args: Record<string, unknown>, thinking?: string) => {
    if (signal?.aborted) return null;
    if (thinking) {
      emit({ type: "thinking", text: thinking });
      await wait(700, signal);
    }
    const id = `a${++seq}`;
    emit({ type: "tool_start", id, name, args: argSummary(name, args), kind: toolKind(name) });
    const t = Date.now();
    const res = await runTool(name, args, { emit });
    await wait(Math.max(0, 600 - (Date.now() - t)), signal);
    emit({ type: "tool_end", id, ms: res.ms ?? Date.now() - t, lines: res.lines });
    return res;
  };

  await tool("consultar_indicadores", { estado: "todos" }, "Calculo los 20 indicadores de diciembre y los comparo con su meta y con noviembre.");
  await tool("consultar_medidas_correctivas", {}, "Reviso qué medidas correctivas ya están abiertas para no duplicarlas.");
  await tool("detalle_indicador", { kpi: "consent_active_rate" }, "Desgloso los indicadores críticos sin medida abierta para encontrar la causa.");
  await tool("detalle_indicador", { kpi: "training_completion_rate" });
  await tool("detalle_indicador", { kpi: "documents_current" });
  await tool("detalle_indicador", { kpi: "soa_orphan_controls" });

  const proposals = INITIAL_ACTIONS.filter((a) => a.status === "propuesta");
  let made = 0;
  for (const [i, a] of proposals.entries()) {
    if (signal?.aborted) return;
    emit({ type: "thinking", text: i === 0 ? "Hay cuatro indicadores críticos sin medida abierta. Propongo una medida para cada uno; quedan esperando tu aprobación." : `Siguiente: ${a.title.toLowerCase()}.` });
    await wait(600, signal);
    const id = `a${++seq}`;
    emit({ type: "tool_start", id, name: "proponer_medida_correctiva", args: argSummary("proponer_medida_correctiva", { kpi: a.kpi, titulo: a.title }), kind: "write" });
    const t = Date.now();
    const created = await proposeFixed(a);
    await wait(500, signal);
    if (created) {
      made++;
      emit({ type: "approval", id: created.id, title: `Registrar la medida correctiva ${created.id}`, detail: `${created.title} · se avisará al Agente de Acciones Correctivas (G6)`, action: created });
    }
    emit({ type: "tool_end", id, ms: Date.now() - t, lines: [`${a.id}: ${a.title}`, created ? "Espera tu aprobación" : "Ya existía; no se duplica"] });
  }
  await logEvent(`Analizó los indicadores de diciembre y propuso ${made} medidas correctivas`, "Agente de Indicadores");
  emit({
    type: "answer",
    text: made === 0 ? "Diciembre ya estaba analizado: las medidas de los indicadores críticos ya existen, así que no propuse nada nuevo. Revísalas en **Acciones correctivas**." : "Diciembre analizado. El cumplimiento global bajó a **63,4 %** y hay **4 indicadores críticos sin medida**: consentimientos vigentes, capacitación completada, documentos vigentes y controles sin riesgo asociado.\n\nDejé **4 medidas propuestas** (MC-2026-014 a MC-2026-017). Revísalas en **Pendientes** y apruébalas o recházalas; después prepara el informe de revisión por la dirección.",
  });
}
