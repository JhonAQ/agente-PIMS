"use client";

import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { ChevronDown, Check, LoaderCircle, Database, Search, TrendingUp, GitMerge, PenLine, FileText, ArrowUp, Wrench, X, Sparkles, Info, Calculator, ListChecks, Globe } from "lucide-react";
import { useAgent, type ChatItem, type ViewId } from "@/components/agent/AgentProvider";
import type { ToolCall } from "@/lib/agent/events";
import { ACTION_STATUS } from "@/lib/agent/demoData";
import { Tag } from "@/components/ui/primitives";

const TOOL_ICON: Record<string, React.ElementType> = {
  consultar_indicadores: Database,
  detalle_indicador: Search,
  ver_tendencia: TrendingUp,
  cruzar_indicadores: GitMerge,
  rellenar_plantilla: FileText,
  proponer_medida_correctiva: PenLine,
  simular_escenario: Calculator,
  consultar_medidas_correctivas: ListChecks,
  gestitel_indicadores: Globe,
  gestitel_registros: Database,
};

const KIND_LABEL = { read: "lectura", draft: "borrador", write: "escritura" } as const;

/** Sugerencias según la pantalla en la que está el usuario */
const SUGGESTIONS: Record<ViewId, string[]> = {
  resumen: ["Prepara la revisión por la dirección de diciembre", "¿Qué empeoró respecto a noviembre?", "Resume el mes en 5 líneas para el Rector"],
  indicadores: ["¿Qué indicador empeoró más este mes?", "¿Llegaremos a la meta de consentimientos en marzo?", "Simula: 40 personas más capacitadas"],
  acciones: ["¿Qué acción correctiva vence primero?", "¿La MC-2026-011 está funcionando?"],
  documentos: ["Prepara la revisión por la dirección de diciembre", "Rellena la sección 4.1 de la Política de seguridad"],
  informe: ["Resume la sección 3.4 en tres líneas", "¿Qué decisiones le pido al Consejo Universitario?"],
  organizacion: ["¿Dónde se usan estos datos?", "¿Qué código tendrá el informe de diciembre?"],
  acerca: ["¿Qué datos personales ves?", "¿Qué no puedes hacer sin aprobación?"],
};

function ThinkingBlock({ item }: { item: Extract<ChatItem, { kind: "thinking" }> }) {
  const [open, setOpen] = useState(false);
  const secs = item.endedAt ? Math.max(1, Math.round((item.endedAt - item.startedAt) / 1000)) : null;
  return (
    <div className="rise">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-1.5 text-[13px] text-faint hover:text-dim">
        {item.done ? <span>Razonó {secs} s</span> : <span className="shimmer font-medium">Pensando…</span>}
        <ChevronDown size={13} className={`transition-transform ${open ? "" : "-rotate-90"}`} />
      </button>
      {(open || !item.done) && (
        <div className="mt-1 space-y-1 border-l-2 border-line pl-3 text-[13px] leading-relaxed text-dim">
          {item.lines.map((l, i) => (
            <p key={i}>{l}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function ToolRow({ call }: { call: ToolCall }) {
  const [open, setOpen] = useState(false);
  const Icon = TOOL_ICON[call.name] ?? Wrench;
  const running = call.status === "running";
  return (
    <div className="rise text-[13px]">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={running} className="flex w-full items-center gap-2 text-left">
        {running ? <LoaderCircle size={14} className="animate-spin text-faint" /> : <Icon size={14} className="text-faint" />}
        <span className="font-mono text-[12.5px] text-ink">{call.name}</span>
        {call.kind !== "read" && <span className={`text-[12px] ${call.kind === "write" ? "text-warn-ink" : "text-faint"}`}>{KIND_LABEL[call.kind]}</span>}
        {!running && <ChevronDown size={13} className={`ml-auto text-faint transition-transform ${open ? "" : "-rotate-90"}`} />}
      </button>
      {!running && call.lines[0] && !open && <div className="ml-[22px] text-[12.5px] text-faint">{call.lines[0]}</div>}
      {open && (
        <ul className="ml-[22px] mt-1 space-y-0.5 text-[12.5px] text-dim">
          <li className="font-mono text-[12px] text-faint">
            {call.args} · {call.ms} ms
          </li>
          {call.lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProposalCard({ actionId }: { actionId: string }) {
  const { actions, decideAction, openAction } = useAgent();
  const a = actions.find((x) => x.id === actionId);
  if (!a) return null;
  const pending = a.status === "propuesta";
  return (
    <div className="rise rounded-lg border border-line bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12px] text-faint">Propone · medida correctiva {a.id}</div>
          <div className="text-[14px] font-medium leading-snug">{a.title}</div>
        </div>
        {!pending && <Tag tone={ACTION_STATUS[a.status].tone}>{a.status === "en_curso" ? "Aprobada" : ACTION_STATUS[a.status].label}</Tag>}
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-dim">{a.action}</p>
      <div className="mt-1 text-[12.5px] text-faint">
        {a.owner} · hasta {a.due}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {pending && (
          <>
            <button onClick={() => decideAction(a.id, true)} className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-[13px] font-medium text-primary-ink hover:bg-primary-hover">
              <Check size={14} /> Aprobar
            </button>
            <button onClick={() => decideAction(a.id, false)} className="inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium text-dim hover:bg-subtle hover:text-ink">
              Rechazar
            </button>
          </>
        )}
        <button onClick={() => openAction(a.id)} className="inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium text-accent hover:bg-accent-soft">
          {pending ? "Revisar el formulario" : "Ver el formulario"}
        </button>
      </div>
    </div>
  );
}

export function AgentPanel() {
  const { chat, run, status, view, agentOpen, setAgentOpen, openDocId } = useAgent();
  const suggestions =
    view === "informe" && openDocId !== "informe-9-3"
      ? openDocId.startsWith("mc:")
        ? ["¿Por qué propusiste esta medida?", "¿Qué indicador debería mejorar con ella?"]
        : ["Resume este documento en tres líneas", "¿Qué indicadores respaldan este documento?"]
      : SUGGESTIONS[view];
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chat]);

  useEffect(() => {
    if (agentOpen) inputRef.current?.focus({ preventScroll: true });
  }, [agentOpen]);

  if (!agentOpen) return null;

  const send = (text?: string) => {
    const t = (text ?? draft).trim();
    if (status === "running" || !t) return;
    run(t);
    setDraft("");
  };

  return (
    <aside
      className="fixed inset-0 z-40 flex min-h-0 flex-col bg-canvas lg:static lg:z-auto lg:h-full lg:w-[400px] lg:shrink-0 lg:border-l lg:border-line"
      aria-label="Agente de Indicadores"
    >
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-4">
        <Sparkles size={16} className="text-ai" />
        <span className="text-[14px] font-semibold">Agente</span>
        {status === "running" && <span className="text-[12.5px] text-faint">trabajando…</span>}
        <button onClick={() => setAgentOpen(false)} aria-label="Cerrar el agente" className="ml-auto grid h-8 w-8 place-items-center rounded-md text-dim hover:bg-subtle hover:text-ink">
          <X size={16} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {chat.length === 0 && (
          <div className="space-y-4 pt-2">
            <p className="text-[14px] leading-relaxed text-dim">
              Leo los indicadores del PIMS, encuentro por qué cambian y redacto los documentos para la dirección. Lo que escribo en el PIMS espera tu aprobación.
            </p>
            <div className="space-y-1.5">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="block w-full rounded-lg border border-line px-3 py-2 text-left text-[13.5px] text-dim transition-colors hover:bg-subtle hover:text-ink">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {chat.map((it, i) => {
          if (it.kind === "user")
            return (
              <div key={i} className="rise ml-auto w-fit max-w-[90%] rounded-xl bg-subtle px-3 py-2 text-[14px] leading-relaxed">
                {it.text}
              </div>
            );
          if (it.kind === "thinking") return <ThinkingBlock key={i} item={it} />;
          if (it.kind === "tool") return <ToolRow key={it.call.id} call={it.call} />;
          if (it.kind === "proposal") return <ProposalCard key={i} actionId={it.actionId} />;
          if (it.kind === "notice")
            return (
              <div key={i} className="flex gap-2 rounded-md bg-subtle px-3 py-2 text-[12.5px] leading-relaxed text-dim">
                <Info size={14} className="mt-0.5 shrink-0 text-faint" /> {it.text}
              </div>
            );
          return (
            <div key={i} className="rise space-y-2 text-[14px] leading-relaxed text-ink [&_strong]:font-semibold">
              <ReactMarkdown>{it.text}</ReactMarkdown>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="shrink-0 border-t border-line p-3">
        {chat.length > 0 && status !== "running" && (
          <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {suggestions.slice(0, 2).map((s) => (
              <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[12.5px] text-dim hover:bg-subtle hover:text-ink">
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex items-end gap-2 rounded-lg border border-line-strong bg-surface p-1.5 pl-3 focus-within:border-ink"
        >
          <label htmlFor="agent-input" className="sr-only">
            Pide algo al agente
          </label>
          <textarea
            ref={inputRef}
            id="agent-input"
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Pregunta o pide algo…"
            className="max-h-32 min-h-[32px] flex-1 resize-none bg-transparent py-1.5 text-[14px] outline-none placeholder:text-faint"
          />
          <button
            type="submit"
            aria-label="Enviar"
            disabled={status === "running" || !draft.trim()}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-primary text-primary-ink hover:bg-primary-hover disabled:opacity-30"
          >
            {status === "running" ? <LoaderCircle size={15} className="animate-spin" /> : <ArrowUp size={16} />}
          </button>
        </form>
        <p className="mt-1.5 px-1 text-[12px] text-faint">No envía datos personales al modelo (Anexo 05).</p>
      </div>
    </aside>
  );
}
