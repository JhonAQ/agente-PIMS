"use client";

import { Check } from "lucide-react";
import { AgentProvider, useAgent } from "@/components/agent/AgentProvider";
import { Sidebar } from "@/components/shell/Sidebar";
import { Topbar } from "@/components/shell/Topbar";
import { AgentPanel } from "@/components/shell/AgentPanel";
import { EvidenceDrawer } from "@/components/copilot/EvidenceDrawer";
import { SummaryView } from "@/components/views/SummaryView";
import { IndicatorsView } from "@/components/views/IndicatorsView";
import { ActionsView } from "@/components/views/ActionsView";
import { DocumentsView } from "@/components/views/DocumentsView";
import { ReportView } from "@/components/views/ReportView";
import { AboutView } from "@/components/views/AboutView";
import { OrganizationView } from "@/components/views/OrganizationView";

function Toast() {
  const { toast } = useAgent();
  if (!toast) return null;
  return (
    <div role="status" className="rise fixed bottom-5 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-[14px] text-primary-ink shadow-xl">
      <Check size={16} className="text-ok" /> {toast}
    </div>
  );
}

function Workspace() {
  const { view } = useAgent();
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden lg:flex-row">
      <Sidebar />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <Topbar />
        <main id="main-scroll" className="min-h-0 flex-1 overflow-y-auto">
          {view === "resumen" && <SummaryView />}
          {view === "indicadores" && <IndicatorsView />}
          {view === "acciones" && <ActionsView />}
          {view === "documentos" && <DocumentsView />}
          {view === "informe" && <ReportView />}
          {view === "organizacion" && <OrganizationView />}
          {view === "acerca" && <AboutView />}
        </main>
      </div>
      <AgentPanel />
      <EvidenceDrawer />
      <Toast />
    </div>
  );
}

export default function Home() {
  return (
    <AgentProvider>
      <div className="h-screen">
        <Workspace />
      </div>
    </AgentProvider>
  );
}
