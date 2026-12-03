"use client";

import React, { useState } from "react";
import { Check, FileText, TrendingUp, ArrowRight } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { ACTION_STATUS, type ActionStatus, type CorrectiveAction } from "@/lib/agent/demoData";
import { evaluateAll, formatKpi } from "@/lib/indicadores/catalog";
import { Button, PageHeader, StatePill, Tag } from "@/components/ui/primitives";

const KPIS = evaluateAll();
const GROUPS: { status: ActionStatus; label: string }[] = [
  { status: "propuesta", label: "Por aprobar" },
  { status: "en_curso", label: "En curso" },
  { status: "cerrada", label: "Cerradas" },
  { status: "rechazada", label: "Rechazadas" },
];

function Field({ id, label, value, area, placeholder, readOnly }: { id: string; label: string; value?: string; area?: boolean; placeholder?: string; readOnly?: boolean }) {
  const cls = `w-full rounded-md border px-3 py-2 text-[14px] outline-none transition-colors placeholder:text-faint ${
    readOnly ? "border-transparent bg-subtle/70 text-ink" : "border-line-strong bg-surface focus:border-ink"
  }`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-dim">
        {label}
      </label>
      {area ? (
        <textarea id={id} rows={2} defaultValue={value} placeholder={placeholder} readOnly={readOnly} className={`${cls} resize-y leading-relaxed`} />
      ) : (
        <input id={id} defaultValue={value} placeholder={placeholder} readOnly={readOnly} className={cls} />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-line pt-5">
      <h3 className="text-[14px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Detail({ a }: { a: CorrectiveAction }) {
  const { decideAction, openEvidence, openDoc } = useAgent();
  const [needed, setNeeded] = useState(true);
  const k = KPIS.find((x) => x.key === a.kpi);
  const pending = a.status === "propuesta";
  const ro = !pending;

  return (
    <article key={a.id} className="rise min-w-0 space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-faint">
          <span>Medida correctiva {a.id}</span>
          <span>·</span>
          <span>propuesta por el agente el {a.created}</span>
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="text-[22px] font-semibold leading-tight tracking-tight">{a.title}</h2>
          <Tag tone={ACTION_STATUS[a.status].tone}>{ACTION_STATUS[a.status].label}</Tag>
        </div>
        {k && (
          <button onClick={() => openEvidence(k.key)} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-dim hover:text-ink">
            <span>Origen: {k.name}</span>
            <span className="font-semibold tabular-nums text-ink">{formatKpi(k.value, k.unit)}</span>
            <span className="text-faint">meta {formatKpi(k.target, k.unit)}</span>
            <StatePill state={k.state} />
            <span className="inline-flex items-center gap-0.5 font-medium text-accent">
              evidencia <ArrowRight size={13} />
            </span>
          </button>
        )}
        {pending && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-warn/8 px-4 py-3">
            <span className="mr-auto text-[13.5px] text-ink">El agente prellenó este formulario. Revísalo y apruébalo para registrarlo en el PIMS.</span>
            <Button variant="ghost" size="sm" onClick={() => decideAction(a.id, false)}>
              Rechazar
            </Button>
            <Button variant="primary" size="sm" onClick={() => decideAction(a.id, true)}>
              <Check size={14} /> Aprobar y registrar
            </Button>
          </div>
        )}
      </header>

      <Section title="1. No conformidad">
        <Field id="desc" label="Descripción de la no conformidad" value={a.desc} area readOnly={ro} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="where" label="Identificada en" value={a.where} readOnly={ro} />
          <Field id="who" label="Identificada por" value="Agente de Indicadores · revisa el auditor del PIMS" readOnly={ro} />
        </div>
        <Field id="cause" label="Causa de la no conformidad" value={a.cause} area readOnly={ro} />
        <Field id="similar" label="Medida correctiva de una no conformidad similar" placeholder="Ninguna en el registro del PIMS" readOnly={ro} />
      </Section>

      <Section title="2. Medida correctiva">
        <div className="space-y-1.5">
          <span className="text-[13px] font-medium text-dim">¿Es necesario tomar medidas correctivas?</span>
          <div className="flex gap-1" role="radiogroup">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={needed === v}
                disabled={ro}
                onClick={() => setNeeded(v)}
                className={`h-8 rounded-md border px-4 text-[13px] font-medium transition-colors disabled:cursor-default ${needed === v ? "border-ink bg-ink text-canvas" : "border-line-strong text-dim hover:bg-subtle"}`}
              >
                {v ? "Sí" : "No"}
              </button>
            ))}
          </div>
        </div>
        <Field id="action" label="Medida correctiva a implementar" value={a.action} area readOnly={ro} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="owner" label="Responsable de la implementación" value={a.owner} readOnly={ro} />
          <Field id="due" label="Fecha límite" value={a.due} readOnly={ro} />
          <Field id="inform" label="Quién debe estar informado" value="Oficial de Protección de Datos · Agente de Acciones Correctivas (G6)" readOnly={ro} />
          <Field id="approved" label="Aprobado por" value={a.status === "propuesta" ? "" : a.status === "rechazada" ? "—" : "Jhonatan · DPO"} placeholder="Se completa al aprobar" readOnly />
        </div>
      </Section>

      <Section title="3. Seguimiento y efectividad">
        {a.effectiveness ? (
          <p className="flex gap-2 rounded-lg bg-ok/8 px-4 py-3 text-[14px] leading-relaxed text-ink">
            <Check size={16} className="mt-0.5 shrink-0 text-ok-ink" />
            {a.effectiveness}
          </p>
        ) : (
          <p className="flex gap-2 text-[14px] leading-relaxed text-dim">
            <TrendingUp size={16} className="mt-0.5 shrink-0 text-faint" />
            Después de la fecha límite el agente vuelve a medir el indicador y propone cerrar la medida solo si volvió a su meta.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="done" label="Implementada el" placeholder="dd/mm/aaaa" value={a.status === "cerrada" ? "28/09/2026" : undefined} readOnly={a.status !== "en_curso"} />
          <Field id="eff" label="Efectividad revisada el" placeholder="dd/mm/aaaa" value={a.status === "cerrada" ? "01/11/2026" : undefined} readOnly={a.status !== "en_curso"} />
        </div>
        <Field id="docs" label="Cambios necesarios en documentos" placeholder="Ej.: actualizar el procedimiento de matrícula" area readOnly={a.status !== "en_curso" && ro} />
        <p className="text-[12.5px] text-faint">Las firmas se registran en el PIMS al aprobar, implementar y revisar la efectividad.</p>
      </Section>

      <footer className="flex justify-end border-t border-line pt-4">
        <Button variant="outline" size="sm" onClick={() => openDoc(`mc:${a.id}`)}>
          <FileText size={14} /> Ver en la plantilla del formulario
        </Button>
      </footer>
    </article>
  );
}

export function ActionsView() {
  const { actions, selectedAction, openAction } = useAgent();
  const current = actions.find((a) => a.id === selectedAction) ?? actions[0];

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-5 py-8 sm:px-10">
      <PageHeader
        title="Acciones correctivas"
        desc="Registro de no conformidades y sus medidas (cláusula 10.2). El agente las propone cuando un indicador cae bajo su umbral y verifica después si funcionaron."
      />
      <div className="grid items-start gap-8 lg:grid-cols-[300px_minmax(0,1fr)]">
        <nav aria-label="Registro de acciones" className="space-y-5 lg:sticky lg:top-0">
          {GROUPS.map((g) => {
            const items = actions.filter((a) => a.status === g.status);
            if (!items.length) return null;
            return (
              <div key={g.status}>
                <div className="mb-1 flex items-center justify-between px-2 text-[12.5px] font-medium text-faint">
                  <span>{g.label}</span>
                  <span className="tabular-nums">{items.length}</span>
                </div>
                <ul className="space-y-0.5">
                  {items.map((a) => {
                    const active = a.id === current.id;
                    return (
                      <li key={a.id}>
                        <button
                          onClick={() => openAction(a.id)}
                          aria-current={active ? "true" : undefined}
                          className={`w-full rounded-md px-2 py-2 text-left transition-colors ${active ? "bg-subtle" : "hover:bg-subtle/60"}`}
                        >
                          <div className={`text-[14px] leading-snug ${active ? "font-medium text-ink" : "text-ink"}`}>{a.title}</div>
                          <div className="mt-0.5 text-[12.5px] text-faint">
                            {a.id} · {a.status === "cerrada" ? "cerrada" : `vence ${a.due}`}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
        <Detail key={current.id + current.status} a={current} />
      </div>
    </div>
  );
}
