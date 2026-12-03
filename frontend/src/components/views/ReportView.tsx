"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Crosshair, ChevronDown, Download, Eye, FileDown, PenLine, Printer, Upload } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { DocumentPages } from "@/components/docs/DocumentSheet";
import { AgentPointer } from "@/components/docs/AgentPointer";
import { buildDoc } from "@/lib/docs/templates";
import { buildMeta } from "@/lib/docs/meta";
import { exportDocx } from "@/lib/docs/exportDocx";
import { Button, ConfirmDialog } from "@/components/ui/primitives";


function ExportMenu({ onPdf, onDocx, disabled }: { onPdf: () => void; onDocx: () => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="ghost" onClick={() => setOpen((o) => !o)} disabled={disabled} aria-expanded={open}>
        <Download size={15} /> Exportar <ChevronDown size={14} />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="rise absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-lg border border-line bg-canvas py-1 shadow-lg">
            {[
              { icon: Printer, label: "PDF (imprimir)", sub: "Hojas A4 tal como se ven", fn: onPdf },
              { icon: FileDown, label: "Word (.docx)", sub: "Misma estructura, editable", fn: onDocx },
            ].map((o) => (
              <button
                key={o.label}
                onClick={() => {
                  setOpen(false);
                  o.fn();
                }}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-subtle"
              >
                <o.icon size={16} className="mt-0.5 text-faint" />
                <span>
                  <span className="block text-[13.5px] font-medium">{o.label}</span>
                  <span className="block text-[12px] text-faint">{o.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ReportView() {
  const { kpis: KPIS, openDocId, doc, actions, org, templates, status, writingDoc, activeSection, setView, prepareDoc, publishDoc, editSection, openEvidence, openAction } = useAgent();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Mientras el agente escribe, la vista sigue su cursor. Si el usuario se desplaza por su cuenta, se deja de
  // seguir y aparece «Seguir al agente» para volver.
  const live = writingDoc === openDocId && status === "running";
  const [follow, setFollow] = useState(true);
  const [wasLive, setWasLive] = useState(live);
  if (wasLive !== live) {
    setWasLive(live);
    if (live) setFollow(true);
  }
  useEffect(() => {
    if (!live) return;
    const stop = () => setFollow(false);
    const onKey = (e: KeyboardEvent) => ["PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End", " "].includes(e.key) && !(e.target as HTMLElement).isContentEditable && stop();
    const box = document.getElementById("main-scroll");
    box?.addEventListener("wheel", stop, { passive: true });
    box?.addEventListener("touchmove", stop, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      box?.removeEventListener("wheel", stop);
      box?.removeEventListener("touchmove", stop);
      window.removeEventListener("keydown", onKey);
    };
  }, [live]);

  // Dónde está el agente respecto de la vista, para el aviso «Agente PIMS está en 3.4 ↓»
  const [where, setWhere] = useState<"arriba" | "abajo" | "visible">("visible");
  useEffect(() => {
    if (!live || follow) return;
    const id = setInterval(() => {
      const el = document.querySelector<HTMLElement>(".sheet-page .doc-agent.live");
      const box = document.getElementById("main-scroll");
      if (!el || !box) return;
      const r = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      setWhere(r.bottom < b.top ? "arriba" : r.top > b.bottom ? "abajo" : "visible");
    }, 300);
    return () => clearInterval(id);
  }, [live, follow]);

  const isForm = openDocId.startsWith("mc:");
  const record = doc(openDocId);
  const def = useMemo(() => buildDoc(openDocId, { org, kpis: KPIS, actions, templates }), [openDocId, org, actions, KPIS, templates]);

  const action = isForm ? actions.find((a) => a.id === openDocId.slice(3)) : undefined;
  const formHistory = useMemo(
    () =>
      action
        ? [
            { date: action.created, version: "0.1", author: "Agente de Indicadores", description: "Propuesta de medida correctiva" },
            ...(action.status !== "propuesta" ? [{ date: action.created, version: "1.0", author: `${org.people.dpo} (${org.roles.dpo})`, description: action.status === "rechazada" ? "Rechazada" : "Aprobada y registrada" }] : []),
          ]
        : [],
    [action, org],
  );

  if (!def) {
    return (
      <div className="mx-auto max-w-[920px] px-10 py-10 text-dim">
        Documento no encontrado.{" "}
        <button className="text-accent underline" onClick={() => setView("documentos")}>
          Volver a Documentos
        </button>
      </div>
    );
  }

  const history = isForm ? formHistory : record.history;
  const docStatus = isForm ? (action?.status === "propuesta" ? "borrador" : "publicado") : record.status;
  const meta = buildMeta(def, org, history, docStatus);
  const writing = writingDoc === openDocId && status === "running";
  const liveId = activeSection ?? def.agentSections.find((x) => !record.sections[x.id])?.id;
  const sectionNo = def.agentSections.find((x) => x.id === liveId)?.title.match(/^\d+(\.\d+)*/)?.[0] ?? "";
  const total = def.agentSections.length;
  const filled = def.agentSections.filter((s) => record.sections[s.id]).length;
  const hasDraft = isForm || filled > 0 || record.status !== "vacio";

  const stateText = isForm
    ? `Medida ${action?.status === "propuesta" ? "por aprobar" : action?.status === "rechazada" ? "rechazada" : "aprobada"}`
    : record.status === "publicado"
      ? `Publicado · versión ${meta.version}`
      : writing
        ? `El agente está redactando · ${filled} de ${total} secciones`
        : record.status === "borrador"
          ? `Borrador ${meta.version} · pendiente de tu revisión`
          : "Sin redactar";

  const fileName = `${meta.code}_${def.title.replace(/[^\p{L}\p{N}]+/gu, "_")}`;

  const doDocx = async () => {
    setExporting(true);
    try {
      const blob = await exportDocx(def, meta, org, isForm ? {} : record.sections);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileName}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  const doPdf = () => {
    const prev = document.title;
    document.title = fileName;
    window.print();
    document.title = prev;
  };

  return (
    <section className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-8" aria-label={def.title}>
      <button onClick={() => (isForm && action ? openAction(action.id) : setView("documentos"))} className="inline-flex items-center gap-1 text-[13px] text-dim hover:text-ink">
        <ArrowLeft size={14} /> {isForm ? "Acciones correctivas" : "Documentos"}
      </button>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight">
            {def.title}
            {isForm && action ? ` · ${action.id}` : ""}
          </h1>
          <p className="text-[13.5px] text-dim">
            {def.clause ? `Cláusula ${def.clause} · recreación de ${def.template}` : `Plantilla subida (${def.template})`} · {meta.code} ·{" "}
            <span className={writing ? "text-ai" : docStatus === "publicado" ? "text-ok-ink" : ""}>{stateText}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!isForm && !hasDraft && !writing ? (
            <Button variant="primary" onClick={() => prepareDoc(openDocId)}>
              Preparar con el agente
            </Button>
          ) : (
            <>
              {!isForm && (
                <Button variant="ghost" onClick={() => setEditing((e) => !e)} disabled={writing || record.status === "publicado"}>
                  {editing ? <Eye size={15} /> : <PenLine size={15} />} {editing ? "Terminar edición" : "Editar"}
                </Button>
              )}
              <ExportMenu onPdf={doPdf} onDocx={doDocx} disabled={writing || exporting} />
              {!isForm && (
                <Button variant="primary" onClick={() => setConfirm(true)} disabled={writing || record.status === "publicado"}>
                  {record.status === "publicado" ? <Check size={15} /> : <Upload size={15} />} {record.status === "publicado" ? "Publicado" : "Publicar en el PIMS"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {editing && (
        <p className="mt-3 rounded-md border border-accent/30 bg-accent-soft px-3 py-2 text-[13px] text-ink">
          Haz clic en el texto de cualquier sección redactada por el agente para corregirlo. Cada corrección queda en el historial de modificaciones.
        </p>
      )}

      <ConfirmDialog open={confirm} title="Publicar en el PIMS" confirmLabel="Publicar versión 1.0" onConfirm={() => publishDoc(openDocId)} onClose={() => setConfirm(false)}>
        «{def.title}» se subirá al módulo Documentos del PIMS como versión 1.0, aprobada por {org.people.dpo} ({org.roles.dpo}). La aprobación queda en el historial de modificaciones.
      </ConfirmDialog>

      <div className="mt-6 rounded-xl bg-subtle px-2 py-6 sm:px-6">
        <DocumentPages
          def={def}
          meta={meta}
          org={org}
          sections={isForm ? {} : record.sections}
          activeSection={writing ? (activeSection ?? def.agentSections.find((x) => !record.sections[x.id])?.id ?? null) : null}
          follow={writing && follow}
          editable={editing}
          onEditSection={(id, text) => editSection(openDocId, id, text)}
          onEvidence={openEvidence}
        />
      </div>

      <AgentPointer active={writing} />
      {writing && (
        <div className="pointer-events-none sticky bottom-5 z-20 mt-[-44px] flex justify-center">
          {follow ? (
            <span className="rise inline-flex items-center gap-2 rounded-full border border-line bg-surface/95 px-3.5 py-1.5 text-[12.5px] text-dim shadow-md backdrop-blur">
              <span className="dot-pulse h-1.5 w-1.5 rounded-full bg-ai" />
              Escribiendo: <span className="font-medium text-ink">{(activeSection ? def.agentSections.find((x) => x.id === activeSection)?.title.replace(/^[\d.]+\s*/, "") : null) ?? "consultando datos del PIMS…"}</span>
            </span>
          ) : (
            <button
              onClick={() => setFollow(true)}
              className="rise pointer-events-auto inline-flex items-center gap-2 rounded-full bg-ai px-3.5 py-1.5 text-[12.5px] font-medium text-white shadow-md hover:opacity-90"
            >
              <Crosshair size={14} />
              Agente PIMS está en {sectionNo || "el documento"}
              {where === "arriba" ? <ArrowUp size={14} /> : where === "abajo" ? <ArrowDown size={14} /> : null}
              <span className="opacity-80">· Seguir</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
