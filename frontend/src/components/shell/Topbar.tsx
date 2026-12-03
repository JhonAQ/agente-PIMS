"use client";

import { useEffect, useRef, useState } from "react";
import { Inbox, Sparkles, Check, X } from "lucide-react";
import { useAgent, type ViewId } from "@/components/agent/AgentProvider";

const TITLES: Record<ViewId, string> = {
  resumen: "Resumen",
  indicadores: "Indicadores",
  acciones: "Acciones correctivas",
  documentos: "Documentos",
  informe: "Documentos",
  organizacion: "Organización",
  acerca: "Acerca del agente",
};

function PendingInbox() {
  const { actions, decideAction, openAction } = useAgent();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pending = actions.filter((a) => a.status === "propuesta");

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Pendientes de aprobación: ${pending.length}`}
        className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors ${open ? "bg-subtle text-ink" : "text-dim hover:bg-subtle hover:text-ink"}`}
      >
        <Inbox size={16} strokeWidth={1.8} />
        Pendientes
        {pending.length > 0 && <span className="min-w-5 rounded-full bg-warn px-1.5 text-center text-[11px] font-semibold tabular-nums text-white">{pending.length}</span>}
      </button>
      {open && (
        <div className="rise absolute right-0 top-10 z-50 w-[380px] overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <div className="text-[14px] font-semibold">Pendientes de tu aprobación</div>
            <div className="text-[12px] text-faint">El agente propone; nada se escribe en el PIMS sin tu visto bueno.</div>
          </div>
          {pending.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px] text-faint">No hay nada pendiente.</div>
          ) : (
            <ul className="max-h-[360px] divide-y divide-line overflow-y-auto">
              {pending.map((a) => (
                <li key={a.id} className="space-y-2 px-4 py-3">
                  <button
                    onClick={() => {
                      openAction(a.id);
                      setOpen(false);
                    }}
                    className="block text-left"
                  >
                    <span className="block text-[13.5px] font-medium hover:underline">{a.title}</span>
                    <span className="text-[12px] text-faint">
                      {a.id} · medida correctiva propuesta por el agente
                    </span>
                  </button>
                  <div className="flex gap-1.5">
                    <button onClick={() => decideAction(a.id, true)} className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[12.5px] font-medium text-primary-ink hover:bg-primary-hover">
                      <Check size={13} /> Aprobar
                    </button>
                    <button onClick={() => decideAction(a.id, false)} className="inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-[12.5px] font-medium text-dim hover:bg-subtle hover:text-ink">
                      <X size={13} /> Rechazar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function Topbar() {
  const { view, agentOpen, setAgentOpen, status } = useAgent();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-canvas px-4 sm:px-6">
      <div className="flex min-w-0 items-baseline gap-2">
        <span className="truncate text-[14px] font-semibold">{TITLES[view]}</span>
        <span className="hidden text-[13px] text-faint sm:inline">· diciembre 2026</span>
      </div>
      <div className="flex items-center gap-1.5">
        <PendingInbox />
        <button
          onClick={() => setAgentOpen(!agentOpen)}
          aria-pressed={agentOpen}
          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[13px] font-medium transition-colors ${
            agentOpen ? "border-ink bg-ink text-canvas" : "border-line-strong text-ink hover:bg-subtle"
          }`}
        >
          <Sparkles size={15} strokeWidth={1.8} className={agentOpen ? "" : "text-ai"} />
          Agente
          {status === "running" && <span className="dot dot-pulse text-ai" aria-label="trabajando" />}
        </button>
      </div>
    </header>
  );
}
