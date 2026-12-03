"use client";

import { FileText, ArrowRight } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { DOCS } from "@/lib/agent/demoData";
import { Button, PageHeader, Tag } from "@/components/ui/primitives";

const PROMPTS: Record<string, string> = {
  "politica-4-1": "Rellena la sección 4.1 Objetivos y medición de la Política de seguridad con los 20 indicadores y sus metas",
  "plan-capacitacion": "Genera el plan de capacitación 2027 a partir de los indicadores",
};

export function DocumentsView() {
  const { setView, run, reportStatus } = useAgent();

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 px-5 py-8 sm:px-10">
      <PageHeader
        title="Documentos"
        desc="Plantillas del curso (ISO/IEC 27701:2025) que el agente rellena con datos del PIMS. Al publicarlas se suben al módulo Documentos y cuentan para el indicador «Documentos vigentes»."
      />
      <ul className="divide-y divide-line border-y border-line">
        {DOCS.map((d) => {
          const isReport = d.id === "informe-9-3";
          const status = isReport ? reportStatus : d.status;
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <FileText size={18} strokeWidth={1.7} className="shrink-0 text-faint" />
              <div className="min-w-0 flex-[1_1_320px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14.5px] font-medium">{d.name}</span>
                  {status === "borrador" && <Tag tone="warn">Borrador</Tag>}
                  {status === "publicado" && <Tag tone="ok">Publicado</Tag>}
                </div>
                <div className="mt-0.5 text-[13px] text-dim">
                  Cláusula {d.clause} · {d.fills}
                </div>
              </div>
              {isReport ? (
                <Button variant={status === "vacio" ? "primary" : "outline"} size="sm" onClick={() => (status === "vacio" ? run(undefined, { report: true }) : setView("informe"))}>
                  {status === "vacio" ? "Preparar con el agente" : "Abrir"} <ArrowRight size={14} />
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => run(PROMPTS[d.id])}>
                  Preparar con el agente
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-[13px] text-faint">Las plantillas base están en la carpeta 03_plantillas_ISO27701_por_afinar del curso.</p>
    </div>
  );
}
