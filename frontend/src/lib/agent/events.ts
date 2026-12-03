import type { CorrectiveAction } from "./demoData";

// Contrato de eventos del agente. La UI consume esta secuencia; hoy la produce
// el runner de demostración (demoRun.ts) y luego la producirá /api/agent por SSE.

export type ToolKind = "read" | "draft" | "write";

export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "tool_start"; id: string; name: string; args: string; kind: ToolKind }
  | { type: "tool_end"; id: string; ms: number; lines: string[] }
  | { type: "doc_section"; sectionId: string; text: string; docId?: string }
  | { type: "approval"; id: string; title: string; detail: string; action?: CorrectiveAction }
  /** Aviso de sistema (por ejemplo, el plan B sin Gemini) */
  | { type: "notice"; text: string }
  | { type: "answer"; text: string }
  | { type: "done" };

export interface ToolCall {
  id: string;
  name: string;
  args: string;
  kind: ToolKind;
  status: "running" | "done";
  ms?: number;
  lines: string[];
}

export interface Approval {
  id: string;
  title: string;
  detail: string;
  status: "pending" | "approved" | "rejected";
}
