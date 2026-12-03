"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AgentEvent, ToolCall } from "@/lib/agent/events";
import { ANALYSIS_PROMPT, DEMO_PROMPT, DEMO_SCRIPT, DOC_SCRIPTS, quickScript } from "@/lib/agent/demoRun";
import type { DocDef, HistoryEntry, Organization } from "@/lib/docs/types";
import { DEFAULT_ORG } from "@/lib/docs/templates";
import { KPIS, MONTHS, evaluateList, type EvaluatedKpi, type KpiWithHistory } from "@/lib/indicadores/catalog";
import { INITIAL_ACTIONS, INITIAL_LOG, type CorrectiveAction, type LogEntry } from "@/lib/agent/demoData";

export type ViewId = "resumen" | "indicadores" | "acciones" | "documentos" | "informe" | "organizacion" | "acerca";
const VIEWS: ViewId[] = ["resumen", "indicadores", "acciones", "documentos", "informe", "organizacion", "acerca"];

/** Un elemento de la conversación, en el orden en que llegó */
export type ChatItem =
  | { kind: "user"; text: string }
  | { kind: "thinking"; lines: string[]; done: boolean; startedAt: number; endedAt?: number }
  | { kind: "tool"; call: ToolCall }
  | { kind: "proposal"; actionId: string }
  | { kind: "answer"; text: string }
  | { kind: "notice"; text: string };

type RunStatus = "idle" | "running" | "done";
export type ReportStatus = "vacio" | "borrador" | "publicado";

export interface DocRecord {
  sections: Record<string, string>;
  status: ReportStatus;
  history: HistoryEntry[];
}
const EMPTY_DOC: DocRecord = { sections: {}, status: "vacio", history: [] };
export const REPORT_ID = "informe-9-3";
const DOC_NAMES: Record<string, string> = {
  "informe-9-3": "Informe de revisión por la dirección",
  "politica-4-1": "Política de seguridad de la información",
  "plan-capacitacion": "Plan de capacitación y concienciación",
};
const today = () => new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });

interface AgentState {
  view: ViewId;
  setView: (v: ViewId) => void;
  agentOpen: boolean;
  setAgentOpen: (open: boolean) => void;
  status: RunStatus;
  chat: ChatItem[];
  /** Estado de cada documento (secciones redactadas, versión e historial) */
  docs: Record<string, DocRecord>;
  doc: (id: string) => DocRecord;
  openDocId: string;
  openDoc: (id: string) => void;
  prepareDoc: (id: string) => void;
  /** «Analizar el mes»: el agente revisa los indicadores y propone las medidas del mes */
  analyzeMonth: () => void;
  publishDoc: (id: string) => void;
  editSection: (docId: string, sectionId: string, text: string) => void;
  writingDoc: string | null;
  activeSection: string | null;
  reportStatus: ReportStatus;
  org: Organization;
  setOrg: (o: Organization) => Promise<"pims" | "local">;
  /** Indicadores: de la base del PIMS si hay conexión, si no del catálogo de demostración */
  kpis: EvaluatedKpi[];
  months: string[];
  dataSource: { source: "pims" | "demo" | "cargando"; ms?: number; computedAt?: string; error?: string };
  refreshKpis: () => Promise<void>;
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
  notify: (msg: string) => void;
  /** Plantillas subidas, convertidas a nuestro modelo de documento */
  templates: Record<string, DocDef>;
  addTemplate: (def: DocDef) => Promise<boolean>;
  removeTemplate: (id: string) => Promise<void>;
}

const Ctx = createContext<AgentState | null>(null);

const now = () =>
  new Date().toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "");

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [view, setViewState] = useState<ViewId>("resumen");
  const [agentOpen, setAgentOpen] = useState(false);
  const [status, setStatus] = useState<RunStatus>("idle");
  const [chat, setChat] = useState<ChatItem[]>([]);
  const [docs, setDocs] = useState<Record<string, DocRecord>>({});
  const [openDocId, setOpenDocId] = useState(REPORT_ID);
  const [writingDoc, setWritingDoc] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [org, setOrgState] = useState<Organization>(DEFAULT_ORG);
  const [kpiData, setKpiData] = useState<{ kpis: EvaluatedKpi[]; months: string[]; meta: AgentState["dataSource"] }>(() => ({
    kpis: evaluateList(KPIS),
    months: MONTHS,
    meta: { source: "cargando" },
  }));

  const refreshKpis = useCallback(async () => {
    try {
      const r = await fetch("/api/indicadores", { cache: "no-store" });
      const d: { source: "pims" | "demo"; kpis: KpiWithHistory[]; months: string[]; ms?: number; computedAt: string; error?: string } = await r.json();
      setKpiData({ kpis: evaluateList(d.kpis), months: d.months, meta: { source: d.source, ms: d.ms, computedAt: d.computedAt, error: d.error } });
    } catch (e) {
      setKpiData((k) => ({ ...k, meta: { source: "demo", error: (e as Error).message } }));
    }
  }, []);

  useEffect(() => {
    refreshKpis();
  }, [refreshKpis]);
  const [actions, setActions] = useState<CorrectiveAction[]>(INITIAL_ACTIONS);
  const [selectedAction, setSelectedAction] = useState(INITIAL_ACTIONS[0].id);
  const [log, setLog] = useState<LogEntry[]>(INITIAL_LOG);
  const [evidenceOpen, openEvidence] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const runSeq = useRef(0);
  const targetDoc = useRef<string | null>(null);
  const orgRef = useRef(org);
  orgRef.current = org;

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
      const who = `${orgRef.current.people.dpo} · DPO`;
      addLog(`${approve ? "Aprobó" : "Rechazó"} la medida correctiva ${id}`, who);
      fetch("/api/acciones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, approve, who }) })
        .then((r) => r.json())
        .then((d) => notify(approve ? `${id} aprobada y registrada${d.ok ? " en el PIMS" : ""}. Se avisó a Acciones Correctivas (G6).` : `${id} rechazada.`))
        .catch(() => notify(approve ? `${id} aprobada (sin conexión: se guardó solo en esta sesión).` : `${id} rechazada.`));
    },
    [addLog, notify],
  );

  const doc = useCallback((id: string) => docs[id] ?? EMPTY_DOC, [docs]);
  const [templates, setTemplates] = useState<Record<string, DocDef>>({});
  const templatesRef = useRef(templates);
  templatesRef.current = templates;
  const docName = (id: string) => DOC_NAMES[id] ?? templatesRef.current[id]?.title ?? id;

  useEffect(() => {
    fetch("/api/plantillas")
      .then((r) => r.json())
      .then((d: { templates: { id: string; definicion: DocDef }[] }) => setTemplates(Object.fromEntries((d.templates ?? []).map((t) => [t.id, t.definicion]))))
      .catch(() => {});
  }, []);

  const addTemplate = useCallback(async (def: DocDef) => {
    try {
      const r = await (await fetch("/api/plantillas", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ def, who: `${orgRef.current.people.dpo} · DPO` }) })).json();
      if (!r.ok) return false;
      setTemplates((t) => ({ ...t, [def.id]: def }));
      setDocs((all) => {
        const { [def.id]: _old, ...rest } = all;
        void _old;
        return rest;
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const removeTemplate = useCallback(async (id: string) => {
    await fetch(`/api/plantillas?id=${encodeURIComponent(id)}&quien=${encodeURIComponent(`${orgRef.current.people.dpo} · DPO`)}`, { method: "DELETE" }).catch(() => {});
    setTemplates(({ [id]: _gone, ...rest }) => {
      void _gone;
      return rest;
    });
  }, []);
  // Documentos con cambios por guardar en app.documento (y el evento para la bitácora)
  const dirtyDocs = useRef(new Map<string, string | undefined>());
  const patchDoc = useCallback((id: string, f: (d: DocRecord) => DocRecord, evento?: string) => {
    dirtyDocs.current.set(id, evento ?? dirtyDocs.current.get(id));
    setDocs((all) => ({ ...all, [id]: f(all[id] ?? EMPTY_DOC) }));
  }, []);

  const openDoc = useCallback(
    (id: string) => {
      setOpenDocId(id);
      setView("informe");
    },
    [setView],
  );

  const publishDoc = useCallback(
    (id: string) => {
      const o = orgRef.current;
      patchDoc(id, (d) => ({
        ...d,
        status: "publicado",
        history: [...d.history, { date: today(), version: "1.0", author: `${o.people.dpo} (${o.roles.dpo})`, description: "Revisado y aprobado; publicado en el módulo Documentos del PIMS" }],
      }), `Publicó «${docName(id)}» (versión 1.0) en el módulo Documentos`);
      addLog(`Publicó «${docName(id)}» en el módulo Documentos`, `${o.people.dpo} · DPO`);
      notify("Documento publicado en el módulo Documentos del PIMS (versión 1.0).");
    },
    [addLog, notify, patchDoc],
  );

  const editSection = useCallback(
    (docId: string, sectionId: string, text: string) => {
      patchDoc(docId, (d) => {
        if (d.sections[sectionId] === text) return d;
        const last = d.history[d.history.length - 1];
        const o = orgRef.current;
        const editedAlready = last && last.description.startsWith("Ajustes del revisor");
        const version = editedAlready ? last.version : (Math.round((parseFloat(last?.version ?? "0.1") + 0.1) * 10) / 10).toFixed(1);
        const entry = { date: today(), version, author: o.people.dpo, description: "Ajustes del revisor sobre el borrador del agente" };
        return { ...d, sections: { ...d.sections, [sectionId]: text }, history: editedAlready ? [...d.history.slice(0, -1), entry] : [...d.history, entry] };
      });
    },
    [patchDoc],
  );

  /** Guarda en app.organizacion (y en el navegador como respaldo). Devuelve dónde quedó guardado. */
  const setOrg = useCallback(async (o: Organization): Promise<"pims" | "local"> => {
    setOrgState(o);
    try {
      localStorage.setItem("organizacion", JSON.stringify(o));
    } catch {}
    try {
      const r = await fetch("/api/organizacion", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(o) });
      const d = await r.json();
      return d.ok ? "pims" : "local";
    } catch {
      return "local";
    }
  }, []);

  useEffect(() => {
    let local: Organization | null = null;
    try {
      const saved = localStorage.getItem("organizacion");
      if (saved) local = { ...DEFAULT_ORG, ...JSON.parse(saved) };
    } catch {}
    if (local) setOrgState(local);
    fetch("/api/organizacion")
      .then((r) => r.json())
      .then((d: { org: Organization | null }) => {
        if (d.org) setOrgState({ ...DEFAULT_ORG, ...d.org, roles: { ...DEFAULT_ORG.roles, ...d.org.roles }, people: { ...DEFAULT_ORG.people, ...d.org.people } });
      })
      .catch(() => {});
  }, []);

  const saveSnapshot = useCallback(async () => {
    const who = `${orgRef.current.people.dpo} · DPO`;
    try {
      const d = await (await fetch("/api/foto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who }) })).json();
      if (d.already) return notify("La foto de este mes ya estaba guardada en core_dashboardsnapshot.");
      if (!d.ok) return notify(d.error ?? "No se pudo guardar la foto del mes.");
      addLog("Guardó la foto mensual de los 20 indicadores", who);
      notify("Foto del mes guardada en core_dashboardsnapshot.");
    } catch {
      notify("Sin conexión: no se guardó la foto del mes.");
    }
  }, [addLog, notify]);

  // Guarda en la base los documentos modificados cuando el agente no está escribiendo en ellos
  useEffect(() => {
    for (const [id, evento] of [...dirtyDocs.current]) {
      if (id === writingDoc || id.startsWith("mc:")) continue;
      const d = docs[id];
      if (!d) continue;
      dirtyDocs.current.delete(id);
      fetch("/api/documentos", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, estado: d.status, secciones: d.sections, historial: d.history, evento, quien: `${orgRef.current.people.dpo} · DPO` }),
      }).catch(() => {});
    }
  }, [docs, writingDoc]);

  // Carga inicial desde la base: medidas correctivas, documentos y bitácora
  useEffect(() => {
    fetch("/api/acciones")
      .then((r) => r.json())
      .then((d: { actions: CorrectiveAction[] }) => d.actions?.length && setActions(d.actions))
      .catch(() => {});
    fetch("/api/documentos")
      .then((r) => r.json())
      .then((d: { docs: { id: string; estado: ReportStatus; secciones: Record<string, string>; historial: HistoryEntry[] }[] }) =>
        setDocs((all) => {
          const next = { ...all };
          for (const x of d.docs ?? []) if (!next[x.id]) next[x.id] = { status: x.estado, sections: x.secciones, history: x.historial };
          return next;
        }),
      )
      .catch(() => {});
    fetch("/api/bitacora")
      .then((r) => r.json())
      .then((d: { log: LogEntry[] }) => d.log?.length && setLog(d.log))
      .catch(() => {});
  }, []);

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
      case "doc_section": {
        const target = ev.docId ?? targetDoc.current;
        if (!target) break;
        setActiveSection(ev.sectionId);
        // Edición pedida en el chat sobre un documento ya redactado: escribe en vivo y queda en el historial
        if (target !== targetDoc.current) {
          setWritingDoc(target);
          const o = orgRef.current;
          patchDoc(
            target,
            (d) => {
              const last = d.history[d.history.length - 1];
              const again = last?.description.startsWith("Ajuste del agente");
              const version = again ? last.version : (Math.round((parseFloat(last?.version ?? "0.1") + 0.1) * 10) / 10).toFixed(1);
              const entry = { date: today(), version, author: "Agente de Indicadores", description: `Ajuste del agente a pedido del ${o.roles.dpo}` };
              return {
                ...d,
                status: d.status === "vacio" ? "vacio" : "borrador",
                sections: { ...d.sections, [ev.sectionId]: ev.text },
                history: again ? [...d.history.slice(0, -1), entry] : [...d.history, entry],
              };
            },
            "Ajuste del agente a pedido del DPO",
          );
          break;
        }
        setDocs((all) => {
          const d = all[target] ?? EMPTY_DOC;
          return { ...all, [target]: { ...d, sections: { ...d.sections, [ev.sectionId]: ev.text } } };
        });
        break;
      }
      case "approval":
        if (ev.action) {
          const a = ev.action;
          setActions((list) => (list.some((x) => x.id === a.id) ? list : [a, ...list]));
        }
        setChat((c) => [...closeThinking(c), { kind: "proposal", actionId: ev.id }]);
        break;
      case "notice":
        setChat((c) => [...c, { kind: "notice", text: ev.text }]);
        break;
      case "answer":
        setChat((c) => [...closeThinking(c), { kind: "answer", text: ev.text }]);
        break;
      case "done":
        setActiveSection(null);
        setStatus("done");
        setWritingDoc(null);
        if (targetDoc.current) {
          const id = targetDoc.current;
          dirtyDocs.current.set(id, undefined);
          setDocs((all) => {
            const d = all[id] ?? EMPTY_DOC;
            return { ...all, [id]: { ...d, status: "borrador" } };
          });
          targetDoc.current = null;
        }
        break;
    }
  }, [patchDoc]);

  const abortRef = useRef<AbortController | null>(null);
  const docsRef = useRef(docs);
  docsRef.current = docs;
  const openDocRef = useRef(openDocId);
  openDocRef.current = openDocId;
  const chatRef = useRef(chat);
  chatRef.current = chat;
  const viewRef = useRef(view);
  viewRef.current = view;

  /** Reproduce un guion local (respaldo si el servidor no responde) */
  const playLocal = useCallback(
    (script: [number, AgentEvent][], seq: number) => {
      let t = 0;
      for (const [delay, ev] of script) {
        t += delay;
        timers.current.push(setTimeout(() => apply(ev, seq), t));
      }
    },
    [apply],
  );

  /** Ejecuta el agente real (/api/agent, Claude + herramientas sobre la base del PIMS) */
  const start = useCallback(
    async (text: string, docId: string | null, fallback: [number, AgentEvent][]) => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const seq = ++runSeq.current;
      targetDoc.current = docId;
      const history = chatRef.current
        .filter((c): c is Extract<ChatItem, { kind: "user" | "answer" }> => c.kind === "user" || c.kind === "answer")
        .slice(-6)
        .map((c) => ({ role: c.kind === "user" ? ("user" as const) : ("model" as const), text: c.text }));
      setAgentOpen(true);
      setStatus("running");
      setChat((c) => [...c, { kind: "user", text }]);
      if (docId) {
        const o = orgRef.current;
        setWritingDoc(docId);
        setDocs((all) => ({
          ...all,
          [docId]: { sections: {}, status: "vacio", history: [{ date: today(), version: "0.1", author: "Agente de Indicadores", description: `Borrador generado con datos del PIMS; pendiente de revisión por el ${o.roles.dpo}` }] },
        }));
        setOpenDocId(docId);
        setView("informe");
      }
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            prompt: text,
            view: viewRef.current,
            docId: docId ?? undefined,
            org: orgRef.current,
            history,
            // Documento abierto en pantalla, para preguntas como «resume este documento»
            openDoc:
              !docId && viewRef.current === "informe" && !openDocRef.current.startsWith("mc:")
                ? { id: openDocRef.current, title: docName(openDocRef.current), sections: docsRef.current[openDocRef.current]?.sections ?? {} }
                : undefined,
          }),
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        let gotDone = false;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 2);
            if (!line.startsWith("data:")) continue;
            const ev = JSON.parse(line.slice(5)) as AgentEvent;
            if (runSeq.current !== seq) return;
            if (ev.type === "done") gotDone = true;
            apply(ev, seq);
          }
        }
        if (!gotDone && runSeq.current === seq) apply({ type: "done" }, seq);
      } catch (e) {
        if (ctrl.signal.aborted || runSeq.current !== seq) return;
        apply({ type: "notice", text: `Sin conexión con el servidor del agente (${(e as Error).message}). Modo demostración.` }, seq);
        playLocal(fallback, seq);
      }
    },
    [apply, playLocal, setView],
  );

  const prepareDoc = useCallback(
    (id: string) => {
      if (id === REPORT_ID) return void start(DEMO_PROMPT, REPORT_ID, DEMO_SCRIPT);
      const d = DOC_SCRIPTS[id];
      if (d) return void start(d.prompt, id, d.script);
      const t = templatesRef.current[id];
      if (t) void start(`Redacta «${t.title}» con los datos del PIMS: ${t.agentSections.length} secciones de la plantilla que subí.`, id, []);
    },
    [start],
  );

  const analyzeMonth = useCallback(() => void start(ANALYSIS_PROMPT, null, []), [start]);

  const run = useCallback(
    (prompt?: string, opts?: { report?: boolean }) => {
      const text = prompt?.trim() || DEMO_PROMPT;
      if (opts?.report || text === DEMO_PROMPT) return prepareDoc(REPORT_ID);
      void start(text, null, quickScript(text));
    },
    [start, prepareDoc],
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
        docs,
        doc,
        openDocId,
        openDoc,
        prepareDoc,
        analyzeMonth,
        publishDoc,
        editSection,
        writingDoc,
        activeSection,
        reportStatus: doc(REPORT_ID).status,
        org,
        setOrg,
        kpis: kpiData.kpis,
        months: kpiData.months,
        dataSource: kpiData.meta,
        refreshKpis,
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
        notify,
        templates,
        addTemplate,
        removeTemplate,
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
