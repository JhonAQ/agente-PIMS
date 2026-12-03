"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, PenLine, Upload, Database, Check, Eye, ArrowLeft } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { REVIEW_SECTIONS } from "@/lib/agent/demoRun";
import { evaluateAll, formatKpi } from "@/lib/indicadores/catalog";
import { Button, ConfirmDialog } from "@/components/ui/primitives";

/** Revela el texto letra por letra cuando la sección se está escribiendo */
function TypeText({ text, live }: { text: string; live: boolean }) {
  const [n, setN] = useState(live ? 0 : text.length);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          clearInterval(id);
          return v;
        }
        return Math.min(text.length, v + 3);
      });
    }, 16);
    return () => clearInterval(id);
  }, [text, live]);
  const typing = live && n < text.length;
  return <span className={typing ? "caret" : ""}>{text.slice(0, live ? n : text.length)}</span>;
}

function Evidence({ k, label }: { k: string; label: string }) {
  const { openEvidence } = useAgent();
  return (
    <button
      onClick={() => openEvidence(k)}
      className="mx-0.5 inline-flex items-center gap-1 rounded border border-[#1d5fc4]/25 bg-[#e8f0fc] px-1.5 align-[1px] font-mono text-[10.5px] text-[#1d5fc4] transition-colors hover:bg-[#d7e5fa]"
      title="Ver de dónde sale este dato"
    >
      <Database size={10} />
      {label}
    </button>
  );
}

const RED = evaluateAll().filter((k) => k.state === "crit");

export function ReportView() {
  const { sections, activeSection, status, setView, run, reportStatus, publishReport } = useAgent();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);
  const filled = REVIEW_SECTIONS.filter((s) => sections[s.id]).length;
  const complete = filled === REVIEW_SECTIONS.length;
  const writing = status === "running" && filled < REVIEW_SECTIONS.length && reportStatus === "vacio";

  const download = () => {
    if (!paperRef.current) return;
    const html = `<html><head><meta charset="utf-8"><title>Informe de revisión por la dirección</title></head><body style="font-family:Calibri,Arial,sans-serif">${paperRef.current.innerHTML}</body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "PIMS-RD-2026-12_Revision_por_la_direccion.doc";
    a.click();
    URL.revokeObjectURL(url);
  };

  const stateText =
    reportStatus === "publicado" ? "Publicado en el PIMS" : complete && !writing ? "Borrador · pendiente de tu revisión" : writing ? `El agente está escribiendo · ${filled} de ${REVIEW_SECTIONS.length} secciones` : "Sin redactar";

  return (
    <section className="mx-auto w-full max-w-[920px] px-5 py-6 sm:px-10" aria-label="Informe de revisión por la dirección">
      <button onClick={() => setView("documentos")} className="inline-flex items-center gap-1 text-[13px] text-dim hover:text-ink">
        <ArrowLeft size={14} /> Documentos
      </button>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight">Informe de revisión por la dirección</h1>
          <p className="text-[13.5px] text-dim">
            Cláusula 9.3 · plantilla Plantilla_en_blanco.docx · <span className={writing ? "text-ai" : reportStatus === "publicado" ? "text-ok-ink" : ""}>{stateText}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {!complete && !writing ? (
            <Button variant="primary" onClick={() => run(undefined, { report: true })}>
              Preparar con el agente
            </Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setEditing((e) => !e)} disabled={writing}>
                {editing ? <Eye size={15} /> : <PenLine size={15} />} {editing ? "Terminar edición" : "Editar"}
              </Button>
              <Button variant="ghost" onClick={download} disabled={writing}>
                <Download size={15} /> Descargar
              </Button>
              <Button variant="primary" onClick={() => setConfirm(true)} disabled={writing || reportStatus === "publicado"}>
                <Upload size={15} /> {reportStatus === "publicado" ? "Publicado" : "Publicar en el PIMS"}
              </Button>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirm} title="Publicar el informe en el PIMS" confirmLabel="Publicar" onConfirm={publishReport} onClose={() => setConfirm(false)}>
        El informe se subirá al módulo Documentos del PIMS como versión 1.0, con tu nombre como revisor. Después podrá verlo la alta dirección.
      </ConfirmDialog>

      <div className="mt-6">
        <div
          ref={paperRef}
          contentEditable={editing}
          suppressContentEditableWarning
          className={`mx-auto max-w-[800px] space-y-5 rounded-md bg-paper px-6 py-8 text-[13.5px] leading-relaxed text-paper-ink shadow-[0_1px_3px_rgba(16,24,40,0.08),0_8px_24px_-8px_rgba(16,24,40,0.12)] ring-1 ring-black/5 outline-none sm:px-12 sm:py-10 ${
            editing ? "!ring-2 !ring-[#1d5fc4]/50" : ""
          }`}
        >
          <header className="space-y-1">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">Universidad Nacional de San Agustín de Arequipa</div>
            <h2 className="text-[19px] font-bold tracking-tight">INFORME DE REVISIÓN POR LA DIRECCIÓN DEL PIMS</h2>
          </header>
          <table className="w-full border-collapse text-[11.5px]">
            <tbody>
              <tr>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Código:</span> PIMS-RD-2026-12</td>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Versión:</span> {reportStatus === "publicado" ? "1.0" : "0.1 (borrador)"}</td>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Fecha:</span> 02-12-2026</td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Creado por:</span> Agente de Indicadores</td>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Aprobado por:</span> {reportStatus === "publicado" ? "Jhonatan · DPO" : "[pendiente]"}</td>
                <td className="border border-slate-300 px-2 py-1"><span className="text-slate-500">Confidencialidad:</span> Uso interno</td>
              </tr>
            </tbody>
          </table>

          {REVIEW_SECTIONS.map((s) => {
            const text = sections[s.id];
            const live = activeSection === s.id;
            return (
              <div
                key={s.id}
                className={`-mx-3 space-y-2 rounded-lg px-3 py-2 transition-colors ${live ? "bg-[#1d5fc4]/[0.05] ring-1 ring-[#1d5fc4]/20" : ""}`}
              >
                <div className="flex items-center gap-2">
                  <h3 className="text-[14.5px] font-semibold">{s.title}</h3>
                  <span className="ml-auto text-[11px]" contentEditable={false}>
                    {text ? (
                      live ? (
                        <span className="font-medium text-[#1d5fc4]">escribiendo…</span>
                      ) : (
                        <span className="flex items-center gap-1 text-emerald-700">
                          <Check size={12} /> listo
                        </span>
                      )
                    ) : (
                      <span className="text-slate-400">en cola</span>
                    )}
                  </span>
                </div>
                {text ? (
                  <>
                    <p className="text-pretty">
                      <TypeText key={text} text={text} live={live} />
                      {s.id === "s3" && !live && <Evidence k="compliance_global" label="compliance_global" />}
                      {s.id === "s4" && !live && <Evidence k="consent_active_rate" label="core_consent · 412" />}
                    </p>
                    {s.id === "s3" && !live && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-[11.5px] tabular-nums">
                          <thead>
                            <tr className="text-left text-slate-500">
                              <th className="border-b border-slate-300 py-1 pr-2 font-semibold">Indicador</th>
                              <th className="border-b border-slate-300 py-1 pr-2 font-semibold">Nov.</th>
                              <th className="border-b border-slate-300 py-1 pr-2 font-semibold">Dic.</th>
                              <th className="border-b border-slate-300 py-1 pr-2 font-semibold">Meta</th>
                              <th className="border-b border-slate-300 py-1 font-semibold">Estado</th>
                            </tr>
                          </thead>
                          <tbody>
                            {RED.map((k) => (
                              <tr key={k.key}>
                                <td className="border-b border-slate-200 py-1 pr-2">{k.name}</td>
                                <td className="border-b border-slate-200 py-1 pr-2">{formatKpi(k.prev, k.unit)}</td>
                                <td className="border-b border-slate-200 py-1 pr-2 font-semibold">{formatKpi(k.value, k.unit)}</td>
                                <td className="border-b border-slate-200 py-1 pr-2">{(k.lowerIsBetter ? "≤ " : "≥ ") + formatKpi(k.target, k.unit)}</td>
                                <td className="border-b border-slate-200 py-1 font-semibold text-rose-700">Crítico</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-1.5" aria-hidden="true">
                    <div className="h-2.5 w-[92%] rounded bg-slate-200/80" />
                    <div className="h-2.5 w-[78%] rounded bg-slate-200/80" />
                    <div className="h-2.5 w-[55%] rounded bg-slate-200/80" />
                  </div>
                )}
              </div>
            );
          })}

          <footer className="flex items-center justify-between border-t border-slate-200 pt-3 text-[10.5px] text-slate-400" contentEditable={false}>
            <span>Generado con datos del PIMS · cada cifra enlaza a su consulta</span>
            <span>Página 1 de 1</span>
          </footer>
        </div>

      </div>
    </section>
  );
}
