"use client";

import { ArrowRight, ArrowDownRight, ArrowUpRight, FileText, Sparkles } from "lucide-react";
import { REPORT_ID, useAgent } from "@/components/agent/AgentProvider";
import { formatKpi, formatNum } from "@/lib/indicadores/catalog";
import { Button, Sparkline, StatePill } from "@/components/ui/primitives";


const ISSUES = [
  {
    kpi: "consent_active_rate",
    action: "MC-2026-014",
    title: "Los consentimientos vigentes siguen cayendo",
    why: "El 71 % de los vencidos son del sistema de matrícula, cuyo formulario no pide renovar el consentimiento al cambiar de semestre.",
    decide: "Aprobar la campaña de renovación antes del semestre 2027-I.",
  },
  {
    kpi: "training_completion_rate",
    action: "MC-2026-015",
    title: "Menos personal capacitado, justo donde ocurren los incidentes",
    why: "4 de los 5 incidentes del trimestre ocurrieron en áreas con menos de la mitad del personal capacitado.",
    decide: "Hacer obligatoria la capacitación en privacidad para quien trata datos personales.",
  },
  {
    kpi: "documents_current",
    action: "MC-2026-016",
    title: "Uno de cada cinco documentos del PIMS está vencido",
    why: "Los documentos no tienen propietario asignado ni aviso de revisión.",
    decide: "Asignar un propietario a cada documento vencido.",
  },
];


export function SummaryView() {
  const { openEvidence, openAction, actions, prepareDoc, openDoc, reportStatus, setView, kpis: KPIS, dataSource, analyzeMonth, status: runStatus } = useAgent();
  // El mes está analizado cuando existen las medidas que propuso el agente al revisar los indicadores
  const analyzed = ISSUES.some((it) => actions.some((a) => a.id === it.action));
  const byKey = (k: string) => KPIS.find((x) => x.key === k)!;
  const global = byKey("compliance_global");
  const n = (s: string) => KPIS.filter((k) => k.state === s).length;
  const IMPROVED = ["security_failed_logins_30d", "incident_avg_resolution_days", "risk_treatment_coverage"].map(byKey);
  const asOf = dataSource.computedAt ? new Date(dataSource.computedAt).toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "") : "02/12/2026";
  const toApprove = actions.filter((a) => a.status === "propuesta").length;
  const d = global.value - global.prev;

  return (
    <div className="mx-auto w-full max-w-[1040px] px-5 py-8 sm:px-10">
      {/* Titular del mes */}
      <section className="space-y-2">
        <div className="text-[13px] text-faint">
          Revisión de diciembre 2026 · {dataSource.source === "pims" ? `calculado en vivo desde la base del PIMS el ${asOf}` : dataSource.source === "cargando" ? "conectando con la base del PIMS…" : "datos de demostración (sin conexión a la base)"}
        </div>
        <h1 className="max-w-[30ch] text-balance text-[28px] font-semibold leading-tight tracking-tight">
          El cumplimiento bajó a {formatNum(global.value)} %. Tres problemas explican casi toda la caída.
        </h1>
      </section>

      {/* Cifras clave */}
      <dl className="mt-7 grid grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
        {[
          { label: "Cumplimiento global", value: `${formatNum(global.value)} %`, sub: `meta ${global.target} % · ${formatNum(d)} pts vs. nov`, tone: "text-crit-ink" },
          { label: "Indicadores críticos", value: n("crit"), sub: `de 20 · ${n("warn")} en alerta`, tone: "" },
          { label: "En meta", value: n("ok"), sub: "de 20 indicadores", tone: "" },
          { label: "Acciones por aprobar", value: toApprove, sub: "propuestas por el agente", tone: "" },
        ].map((s, i) => (
          <div key={s.label} className={`bg-canvas py-4 pr-4 ${i % 2 ? "pl-5" : "sm:pl-5"} ${i === 0 ? "sm:!pl-0" : ""}`}>
            <dt className="text-[13px] text-dim">{s.label}</dt>
            <dd className="mt-1 text-[26px] font-semibold leading-none tabular-nums tracking-tight">{s.value}</dd>
            <dd className={`mt-1.5 text-[12.5px] ${s.tone || "text-faint"}`}>{s.sub}</dd>
          </div>
        ))}
      </dl>

      {/* Problemas */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold">Lo que necesita una decisión</h2>
          {analyzed && (
            <button onClick={analyzeMonth} disabled={runStatus === "running"} className="text-[13px] font-medium text-dim hover:text-ink hover:underline disabled:opacity-50">
              Volver a analizar
            </button>
          )}
        </div>
        {!analyzed ? (
          <div className="mt-3 flex flex-col items-start gap-3 rounded-lg border border-dashed border-line px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[15px] font-medium">Diciembre aún no se analizó</div>
              <p className="mt-1 max-w-[560px] text-[13.5px] leading-relaxed text-dim">
                Los indicadores ya están calculados. El agente revisa los críticos, busca la causa y propone una medida correctiva para cada uno; tú las apruebas o rechazas.
              </p>
            </div>
            <Button variant="primary" onClick={analyzeMonth} disabled={runStatus === "running"}>
              <Sparkles size={15} /> {runStatus === "running" ? "Analizando…" : "Analizar el mes"}
            </Button>
          </div>
        ) : (
        <ol className="mt-3 divide-y divide-line border-y border-line">
          {ISSUES.map((it, i) => {
            const k = byKey(it.kpi);
            const status = actions.find((a) => a.id === it.action)?.status ?? "propuesta";
            return (
              <li key={it.kpi} className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_220px]">
                <div className="flex gap-4">
                  <span className="mt-0.5 text-[14px] font-semibold tabular-nums text-faint">{i + 1}</span>
                  <div className="min-w-0 space-y-2">
                    <h3 className="text-[15.5px] font-semibold leading-snug">{it.title}</h3>
                    <p className="text-[14px] leading-relaxed text-dim">
                      <span className="font-medium text-ink">Por qué: </span>
                      {it.why}
                    </p>
                    <p className="text-[14px] leading-relaxed text-dim">
                      <span className="font-medium text-ink">Qué decidir: </span>
                      {it.decide}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[13px] font-medium">
                      <button onClick={() => openAction(it.action)} className="inline-flex items-center gap-1 text-accent hover:underline">
                        {status === "propuesta" ? `Revisar la medida ${it.action}` : `Medida ${it.action} · ${status === "rechazada" ? "rechazada" : "aprobada"}`}
                        <ArrowRight size={14} />
                      </button>
                      <button onClick={() => openEvidence(it.kpi)} className="text-dim hover:text-ink hover:underline">
                        Ver evidencia
                      </button>
                    </div>
                  </div>
                </div>
                <button onClick={() => openEvidence(it.kpi)} className="flex items-center justify-between gap-3 self-start rounded-lg border border-line px-3.5 py-3 text-left transition-colors hover:bg-subtle md:flex-col md:items-start">
                  <div>
                    <div className="text-[12.5px] text-dim">{k.name}</div>
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="text-[20px] font-semibold tabular-nums">{formatKpi(k.value, k.unit)}</span>
                      <span className="text-[12.5px] text-faint">meta {formatKpi(k.target, k.unit)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Sparkline values={k.history} state={k.state} width={110} />
                    <StatePill state={k.state} />
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
        )}
      </section>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {/* Lo que mejoró */}
        <section>
          <h2 className="text-[16px] font-semibold">Lo que mejoró</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {IMPROVED.map((k) => {
              const delta = k.value - k.prev;
              const Icon = delta > 0 ? ArrowUpRight : ArrowDownRight;
              return (
                <li key={k.key}>
                  <button onClick={() => openEvidence(k.key)} className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-subtle/60">
                    <span className="text-[14px]">{k.name}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[13.5px] tabular-nums text-ok-ink">
                      <Icon size={14} /> {formatKpi(k.prev, k.unit)} → {formatKpi(k.value, k.unit)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button onClick={() => setView("indicadores")} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
            Ver los 20 indicadores <ArrowRight size={14} />
          </button>
        </section>

        {/* Siguiente paso */}
        <section>
          <h2 className="text-[16px] font-semibold">Siguiente paso</h2>
          <div className="mt-3 rounded-lg border border-line p-5">
            <div className="flex items-start gap-3">
              <FileText size={18} className="mt-0.5 text-faint" />
              <div className="space-y-1">
                <div className="text-[14.5px] font-medium">Informe de revisión por la dirección</div>
                <p className="text-[13.5px] leading-relaxed text-dim">
                  {reportStatus === "vacio"
                    ? "El agente lo redacta sobre la plantilla del curso con estos datos; tú lo revisas antes de publicarlo."
                    : reportStatus === "borrador"
                      ? "El borrador está listo para tu revisión."
                      : "Publicado en el módulo Documentos del PIMS."}
                </p>
              </div>
            </div>
            <div className="mt-4">
              {reportStatus === "vacio" ? (
                <Button variant="primary" onClick={() => prepareDoc(REPORT_ID)}>
                  Preparar con el agente
                </Button>
              ) : (
                <Button variant="outline" onClick={() => openDoc(REPORT_ID)}>
                  Abrir el informe <ArrowRight size={15} />
                </Button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
