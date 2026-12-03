"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, ArrowRight, Upload, LoaderCircle, Trash2, FileUp } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { DOCS } from "@/lib/agent/demoData";
import { DocumentPages } from "@/components/docs/DocumentSheet";
import { buildMeta } from "@/lib/docs/meta";
import type { DocDef } from "@/lib/docs/types";
import { Button, ConfirmDialog, PageHeader, Tag } from "@/components/ui/primitives";

interface Parsed {
  def: DocDef;
  fields: string[];
  stats: { headings: number; tables: number; agentSections: number; paragraphs: number };
}

function DocRow({ id, name, detail, template, onRemove }: { id: string; name: string; detail: string; template: string; onRemove?: () => void }) {
  const { doc, openDoc, prepareDoc, writingDoc } = useAgent();
  const r = doc(id);
  const writing = writingDoc === id;
  const last = r.history[r.history.length - 1];
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
      <FileText size={18} strokeWidth={1.7} className="shrink-0 text-faint" />
      <div className="min-w-0 flex-[1_1_320px]">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => openDoc(id)} className="text-left text-[14.5px] font-medium hover:underline">
            {name}
          </button>
          {writing && <Tag tone="ai">Redactando…</Tag>}
          {!writing && r.status === "borrador" && <Tag tone="warn">Borrador {last?.version}</Tag>}
          {r.status === "publicado" && <Tag tone="ok">Publicado {last?.version}</Tag>}
        </div>
        <div className="mt-0.5 text-[13px] text-dim">{detail}</div>
        <div className="mt-0.5 text-[12.5px] text-faint">Plantilla: {template}</div>
      </div>
      <div className="flex items-center gap-1.5">
        {r.status === "vacio" && !writing ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => openDoc(id)}>
              Ver plantilla
            </Button>
            <Button variant="primary" size="sm" onClick={() => prepareDoc(id)}>
              Preparar con el agente
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" onClick={() => openDoc(id)}>
            Abrir <ArrowRight size={14} />
          </Button>
        )}
        {onRemove && !writing && (
          <button onClick={onRemove} aria-label={`Quitar ${name}`} title="Quitar plantilla" className="grid h-8 w-8 place-items-center rounded-md text-faint hover:bg-subtle hover:text-crit-ink">
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </li>
  );
}

/** Vista previa de una plantilla subida antes de agregarla */
function UploadPreview({ parsed, onCancel, onConfirm, saving }: { parsed: Parsed; onCancel: () => void; onConfirm: () => void; saving: boolean }) {
  const { org } = useAgent();
  const meta = useMemo(() => buildMeta(parsed.def, org, [], "vacio"), [parsed.def, org]);
  const fields = parsed.fields.filter((f) => f.length < 40).slice(0, 12);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/30 p-3 sm:p-6" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vista previa de la plantilla"
        onClick={(e) => e.stopPropagation()}
        className="rise flex max-h-full w-full max-w-[1080px] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
      >
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-[16px] font-semibold">{parsed.def.title}</h2>
          <p className="mt-0.5 text-[13px] text-dim">
            Leímos {parsed.def.template}. Así queda en nuestra recreación: los datos de la organización se ponen solos y el agente redacta las secciones marcadas.
          </p>
        </div>
        <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-4 overflow-y-auto border-b border-line px-5 py-4 text-[13px] md:border-b-0 md:border-r">
            <dl className="grid grid-cols-2 gap-2">
              {[
                ["Títulos", parsed.stats.headings],
                ["Tablas", parsed.stats.tables],
                ["Párrafos", parsed.stats.paragraphs],
                ["Para el agente", parsed.stats.agentSections],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-subtle px-2.5 py-2">
                  <dt className="text-[12px] text-dim">{k}</dt>
                  <dd className="text-[17px] font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <div className="mb-1.5 font-medium">Secciones que redacta el agente</div>
              {parsed.def.agentSections.length ? (
                <ol className="list-decimal space-y-1 pl-4 text-dim">
                  {parsed.def.agentSections.map((s) => (
                    <li key={s.id}>{s.title.replace(/^[\d.]+\s*/, "")}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-dim">Ninguna: la plantilla no tiene títulos vacíos ni [marcadores] de texto. Se guardará como formulario para llenar a mano.</p>
              )}
            </div>
            {fields.length > 0 && (
              <div>
                <div className="mb-1.5 font-medium">Campos detectados</div>
                <div className="flex flex-wrap gap-1">
                  {fields.map((f) => (
                    <span key={f} className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11.5px] text-dim">
                      [{f}]
                    </span>
                  ))}
                </div>
              </div>
            )}
            <p className="text-[12px] text-faint">El archivo original no se guarda: solo su estructura.</p>
          </aside>
          <div className="min-h-[320px] overflow-y-auto bg-subtle px-3 py-4">
            <DocumentPages def={parsed.def} meta={meta} org={org} sections={{}} activeSection={null} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={saving}>
            {saving ? <LoaderCircle size={15} className="animate-spin" /> : <Upload size={15} />} Agregar a Documentos
          </Button>
        </div>
      </div>
    </div>
  );
}

export function DocumentsView() {
  const { templates, addTemplate, removeTemplate, notify, openDoc } = useAgent();
  const fileRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [removing, setRemoving] = useState<DocDef | null>(null);
  const uploaded = Object.values(templates);

  const read = async (f?: File | null) => {
    setError("");
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return setError("Sube un documento de Word (.docx). Los .doc antiguos y los PDF no se pueden leer.");
    setReading(true);
    try {
      const body = new FormData();
      body.append("archivo", f);
      const d = await (await fetch("/api/plantillas", { method: "POST", body })).json();
      if (d.error) setError(d.error);
      else setParsed(d);
    } catch {
      setError("No se pudo leer el archivo. Revisa tu conexión.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const confirm = async () => {
    if (!parsed) return;
    setSaving(true);
    const ok = await addTemplate(parsed.def);
    setSaving(false);
    if (!ok) return setError("No se pudo guardar la plantilla en el PIMS.");
    const id = parsed.def.id;
    setParsed(null);
    notify(`Plantilla «${parsed.def.title}» agregada. Ya puedes prepararla con el agente.`);
    openDoc(id);
  };

  return (
    <div className="mx-auto w-full max-w-[1040px] space-y-6 px-5 py-8 sm:px-10">
      <PageHeader
        title="Documentos"
        desc="Recreaciones de las plantillas del curso (ISO/IEC 27701:2025) que el agente rellena con datos del PIMS. Al publicarlas se suben al módulo Documentos y cuentan para el indicador «Documentos vigentes»."
        right={
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={reading}>
            {reading ? <LoaderCircle size={15} className="animate-spin" /> : <FileUp size={15} />} {reading ? "Leyendo…" : "Subir plantilla .docx"}
          </Button>
        }
      />
      <input ref={fileRef} type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="hidden" onChange={(e) => read(e.target.files?.[0])} />
      {error && <p className="rounded-md border border-crit/30 bg-crit/5 px-3 py-2 text-[13px] text-crit-ink">{error}</p>}

      <ul className="divide-y divide-line border-y border-line">
        {DOCS.map((d) => (
          <DocRow key={d.id} id={d.id} name={d.name} detail={`Cláusula ${d.clause} · ${d.fills}`} template={d.template} />
        ))}
      </ul>

      <section className="space-y-2">
        <h2 className="text-[15px] font-semibold">Plantillas subidas</h2>
        {uploaded.length > 0 && (
          <ul className="divide-y divide-line border-y border-line">
            {uploaded.map((t) => (
              <DocRow
                key={t.id}
                id={t.id}
                name={t.title}
                detail={t.agentSections.length ? `${t.agentSections.length} secciones las redacta el agente` : "Formulario para llenar a mano"}
                template={t.template}
                onRemove={() => setRemoving(t)}
              />
            ))}
          </ul>
        )}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            read(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-lg border border-dashed px-4 py-5 text-center text-[13px] transition-colors ${dragging ? "border-accent bg-accent-soft" : "border-line-strong text-dim"}`}
        >
          Arrastra aquí una plantilla .docx de tu organización, o{" "}
          <button onClick={() => fileRef.current?.click()} className="text-accent underline-offset-2 hover:underline">
            elígela
          </button>
          . La convertimos a nuestro formato: títulos, tablas y [campos]; los títulos sin texto los redacta el agente.
        </div>
      </section>

      <p className="text-[13px] text-faint">Los formularios de medidas correctivas se abren desde cada medida en Acciones correctivas.</p>

      {parsed && <UploadPreview parsed={parsed} saving={saving} onCancel={() => setParsed(null)} onConfirm={confirm} />}
      <ConfirmDialog
        open={!!removing}
        title="Quitar plantilla"
        confirmLabel="Quitar"
        onConfirm={() => {
          if (removing) removeTemplate(removing.id).then(() => notify(`Plantilla «${removing.title}» quitada.`));
        }}
        onClose={() => setRemoving(null)}
      >
        Se quitará «{removing?.title}» y su borrador, si lo tiene. Las plantillas del curso no se ven afectadas.
      </ConfirmDialog>
    </div>
  );
}
