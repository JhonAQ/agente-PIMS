"use client";

import { FileText, ArrowRight } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { DOCS } from "@/lib/agent/demoData";
import { Button, PageHeader, Tag } from "@/components/ui/primitives";

export function DocumentsView() {
  const { doc, openDoc, prepareDoc, writingDoc } = useAgent();

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 px-5 py-8 sm:px-10">
      <PageHeader
        title="Documentos"
        desc="Recreaciones de las plantillas del curso (ISO/IEC 27701:2025) que el agente rellena con datos del PIMS. Al publicarlas se suben al módulo Documentos y cuentan para el indicador «Documentos vigentes»."
      />
      <ul className="divide-y divide-line border-y border-line">
        {DOCS.map((d) => {
          const r = doc(d.id);
          const writing = writingDoc === d.id;
          const last = r.history[r.history.length - 1];
          return (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <FileText size={18} strokeWidth={1.7} className="shrink-0 text-faint" />
              <div className="min-w-0 flex-[1_1_320px]">
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => openDoc(d.id)} className="text-left text-[14.5px] font-medium hover:underline">
                    {d.name}
                  </button>
                  {writing && <Tag tone="ai">Redactando…</Tag>}
                  {!writing && r.status === "borrador" && <Tag tone="warn">Borrador {last?.version}</Tag>}
                  {r.status === "publicado" && <Tag tone="ok">Publicado {last?.version}</Tag>}
                </div>
                <div className="mt-0.5 text-[13px] text-dim">
                  Cláusula {d.clause} · {d.fills}
                </div>
                <div className="mt-0.5 text-[12.5px] text-faint">Plantilla: {d.template}</div>
              </div>
              {r.status === "vacio" && !writing ? (
                <div className="flex gap-1.5">
                  <Button variant="ghost" size="sm" onClick={() => openDoc(d.id)}>
                    Ver plantilla
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => prepareDoc(d.id)}>
                    Preparar con el agente
                  </Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => openDoc(d.id)}>
                  Abrir <ArrowRight size={14} />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-[13px] text-faint">Los formularios de medidas correctivas se abren desde cada medida en Acciones correctivas.</p>
    </div>
  );
}
