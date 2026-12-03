"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AgentEvent, ToolCall } from "@/lib/agent/events";
import { DEMO_PROMPT, DEMO_SCRIPT, quickScript } from "@/lib/agent/demoRun";
import { INITIAL_ACTIONS, INITIAL_LOG, type CorrectiveAction, type LogEntry } from "@/lib/agent/demoData";

export type ViewId = "resumen" | "indicadores" | "acciones" | "documentos" | "informe" | "acerca";
const VIEWS: ViewId[] = ["resumen", "indicadores", "acciones", "documentos", "informe", "acerca"];

/** Un elemento de la conversación, en el orden en que llegó */
export type ChatItem =
  | { kind: "user"; text: string }
  | { kind: "thinking"; lines: string[]; done: boolean; startedAt: number; endedAt?: number }
  | { kind: "tool"; call: ToolCall }
  | { kind: "proposal"; actionId: string }
  | { kind: "answer"; text: string };

type RunStatus = "idle" | "running" | "done";
export type ReportStatus = "vacio" | "borrador" | "publicado";

interface AgentState {
  view: ViewId;
  setView: (v: ViewId) => void;
  agentOpen: boolean;
  setAgentOpen: (open: boolean) => void;
  status: RunStatus;
  chat: ChatItem[];
  sections: Record<string, string>;
  activeSection: string | null;
  reportStatus: ReportStatus;
  publishReport: () => void;
  actions: CorrectiveAction[];
  decideAction: (id: string, approve: boolean) => void;
  selectedAction: string;
  openAction: (id: string) => void;
  log: LogEntry[];
  saveSnapshot: () => void;
  run: (prompt?: string, opts?: { report?: boolean }) => void;
  evidenceOpen: string | null;
  openEvidence: (key: string | null) => void;
  toast: string | null;
}

const Ctx = createContext<AgentState | null>(null);

const now = () =>
  new Date().toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "");

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [view, setViewState] = useState<ViewId>("resumen");
  const [agentOpen, setAgentOpen] = useState(false);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [chat, setChat] = useState<ChatItem[]>([]);
  const [sections, setSections] = useState<Record<string, string>>({});
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [reportStatus, setReportStatus] = useState<ReportStatus>("vacio");
  const [actions, setActions] = useState<CorrectiveAction[]>(INITIAL_ACTIONS);
  const [selectedAction, setSelectedAction] = useState(INITIAL_ACTIONS[0].id);
  const [log, setLog] = useState<LogEntry[]>(INITIAL_LOG);
  const [evidenceOpen, openEvidence] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const runSeq = useRef(0);
  const writesReport = useRef(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((t) => (t === msg ? null : t)), 3200);
  }, []);

  const addLog = useCallback((what: string, who = "Jhonatan · DPO") => setLog((l) => [{ when: now(), what, who }, ...l]), []);

  // Cada cambio de vista entra al historial del navegador: el botón «Atrás» funciona
  const setView = useCallback((v: ViewId) => {
    setViewState(v);
    if (window.location.hash.slice(1) !== v) history.pushState(null, "", `#${v}`);
    document.getElementById("main-scroll")?.scrollTo({ top: 0 });
  }, []);

  const openAction = useCallback(
    (id: string) => {
      setSelectedAction(id);
      setView("acciones");
    },
    [setView],
  );

  const decideAction = useCallback(
    (id: string, approve: boolean) => {
      setActions((a) => a.map((x) => (x.id === id ? { ...x, status: approve ? "en_curso" : "rechazada" } : x)));
      addLog(`${approve ? "Aprobó" : "Rechazó"} la medida correctiva ${id}`);
      notify(approve ? `${id} aprobada y registrada en el PIMS. Se avisó a Acciones Correctivas (G6).` : `${id} rechazada.`);
    },
    [addLog, notify],
  );

  const publishReport = useCallback(() => {
    setReportStatus("publicado");
    addLog("Publicó el informe de revisión por la dirección en el módulo Documentos");
    notify("Informe publicado en el módulo Documentos del PIMS.");
  }, [addLog, notify]);

  const saveSnapshot = useCallback(() => {
    addLog("Guardó la foto mensual de diciembre (20 indicadores)");
    notify("Foto de diciembre guardada en core_dashboardsnapshot.");
  }, [addLog, notify]);

  const apply = useCallback((ev: AgentEvent, seq: number) => {
    const id = (x: string) => `${seq}-${x}`;
    const closeThinking = (c: ChatItem[]) => c.map((it) => (it.kind === "thinking" && !it.done ? { ...it, done: true, endedAt: Date.now() } : it));
    switch (ev.type) {
      case "thinking":
        setChat((c) => {
          const last = c[c.length - 1];
          if (last && last.kind === "thinking" && !last.done) return [...c.slice(0, -1), { ...last, lines: [...last.lines, ev.text] }];
          return [...c, { kind: "thinking", lines: [ev.text], done: false, startedAt: Date.now() }];
        });
        break;
      case "tool_start":
        setChat((c) => [...closeThinking(c), { kind: "tool", call: { id: id(ev.id), name: ev.name, args: ev.args, kind: ev.kind, status: "running", lines: [] } }]);
        break;
      case "tool_end":
        setChat((c) => c.map((it) => (it.kind === "tool" && it.call.id === id(ev.id) ? { ...it, call: { ...it.call, status: "done", ms: ev.ms, lines: ev.lines } } : it)));
        break;
      case "doc_section":
        setActiveSection(ev.sectionId);
        setSections((s) => ({ ...s, [ev.sectionId]: ev.text }));
        break;
      case "approval":
        setChat((c) => [...closeThinking(c), { kind: "proposal", actionId: ev.id }]);
        break;
      case "answer":
        setChat((c) => [...closeThinking(c), { kind: "answer", text: ev.text }]);
        break;
      case "done":
        setActiveSection(null);
        setStatus("done");
        if (writesReport.current) setReportStatus("borrador");
        break;
    }
  }, []);

  const run = useCallback(
    (prompt?: string, opts?: { report?: boolean }) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      const text = prompt?.trim() || DEMO_PROMPT;
      const isReview = !!opts?.report || text === DEMO_PROMPT;
      const seq = ++runSeq.current;
      writesReport.current = isReview;
      setAgentOpen(true);
      setStatus("running");
      setChat((c) => [...c, { kind: "user", text }]);
      if (isReview) {
        setSections({});
        setReportStatus("vacio");
        setView("informe");
      }
      let t = 0;
      for (const [delay, ev] of isReview ? DEMO_SCRIPT : quickScript(text)) {
        t += delay;
        timers.current.push(setTimeout(() => apply(ev, seq), t));
      }
    },
    [apply, setView],
  );

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Navegación por URL: #indicadores, #acciones… y #demo lanza la revisión por la dirección
  useEffect(() => {
    const fromHash = () => {
      const h = window.location.hash.slice(1);
      if (h === "demo") run(undefined, { report: true });
      else if (VIEWS.includes(h as ViewId)) setViewState(h as ViewId);
      else if (!h) setViewState("resumen");
    };
    fromHash();
    window.addEventListener("popstate", fromHash);
    return () => window.removeEventListener("popstate", fromHash);
  }, [run]);

  return (
    <Ctx.Provider
      value={{
        view,
        setView,
        agentOpen,
        setAgentOpen,
        status,
        chat,
        sections,
        activeSection,
        reportStatus,
        publishReport,
        actions,
        decideAction,
        selectedAction,
        openAction,
        log,
        saveSnapshot,
        run,
        evidenceOpen,
        openEvidence,
        toast,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAgent() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAgent debe usarse dentro de <AgentProvider>");
  return ctx;
}
