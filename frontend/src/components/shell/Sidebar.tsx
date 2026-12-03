"use client";

import React from "react";
import { LayoutDashboard, Gauge, ListChecks, FileText, Info, Building2, LogOut } from "lucide-react";
import { useAgent, type ViewId } from "@/components/agent/AgentProvider";
import { ThemeToggle } from "@/components/ui/primitives";

type Item = { id: ViewId; label: string; icon: React.ElementType; count?: number; also?: ViewId[] };

function NavButton({ it }: { it: Item }) {
  const { view, setView } = useAgent();
  const active = view === it.id || !!it.also?.includes(view);
  const Icon = it.icon;
  return (
    <button
      onClick={() => setView(it.id)}
      aria-current={active ? "page" : undefined}
      className={`flex h-9 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 text-[14px] transition-colors ${
        active ? "bg-subtle font-medium text-ink" : "text-dim hover:bg-subtle/70 hover:text-ink"
      }`}
    >
      <Icon size={17} strokeWidth={1.8} className={active ? "text-ink" : "text-faint"} />
      <span className="truncate">{it.label}</span>
      {!!it.count && (
        <span className="ml-auto text-[12px] font-medium tabular-nums text-warn-ink" aria-label={`${it.count} por aprobar`}>
          {it.count}
        </span>
      )}
    </button>
  );
}

export function Sidebar() {
  const { actions, dataSource } = useAgent();
  const toApprove = actions.filter((a) => a.status === "propuesta").length;

  const items: Item[] = [
    { id: "resumen", label: "Resumen", icon: LayoutDashboard },
    { id: "indicadores", label: "Indicadores", icon: Gauge },
    { id: "acciones", label: "Acciones correctivas", icon: ListChecks, count: toApprove },
    { id: "documentos", label: "Documentos", icon: FileText, also: ["informe"] },
  ];

  return (
    <aside className="flex w-full shrink-0 flex-col gap-5 border-b border-line bg-rail px-3 py-3 lg:h-full lg:w-[220px] lg:border-b-0 lg:border-r lg:py-4">
      <div className="flex items-center gap-2.5 px-2">
        <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
          <rect width="26" height="26" rx="6" fill="var(--primary)" />
          <path d="M7 18v-4M11 18V8M15 18v-6M19 18v-9" stroke="var(--primary-ink)" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[14px] font-semibold">Indicadores PIMS</div>
          <div className="text-[12px] text-faint">UNSA · Grupo 8</div>
        </div>
      </div>

      <nav className="-mx-3 flex gap-0.5 overflow-x-auto px-3 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0" aria-label="Secciones">
        {items.map((it) => (
          <NavButton key={it.id} it={it} />
        ))}
      </nav>

      <div className="mt-auto hidden space-y-1 lg:block">
        <NavButton it={{ id: "organizacion", label: "Organización", icon: Building2 }} />
        <NavButton it={{ id: "acerca", label: "Acerca del agente", icon: Info }} />
        <div className="flex items-center justify-between border-t border-line px-2.5 pt-3">
          <span
            className="flex items-center gap-1.5 text-[12px] text-faint"
            title={dataSource.source === "pims" ? `Base del PIMS en Supabase · rol de solo lectura agente_ro${dataSource.ms ? ` · ${dataSource.ms} ms` : ""}` : dataSource.error ?? ""}
          >
            <span className={`dot ${dataSource.source === "pims" ? "text-ok" : dataSource.source === "cargando" ? "dot-pulse text-faint" : "text-warn"}`} />
            {dataSource.source === "pims" ? "Conectado al PIMS" : dataSource.source === "cargando" ? "Conectando…" : "Datos de demostración"}
          </span>
          <span className="flex items-center gap-1">
            <button
              onClick={async () => {
                await fetch("/api/logout", { method: "POST" }).catch(() => null);
                window.location.replace("/login");
              }}
              className="rounded-md p-1.5 text-faint hover:bg-subtle hover:text-ink"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <LogOut size={15} />
            </button>
            <ThemeToggle />
          </span>
        </div>
      </div>
    </aside>
  );
}
