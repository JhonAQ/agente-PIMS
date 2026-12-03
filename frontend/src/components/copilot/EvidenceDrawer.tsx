"use client";

import { useEffect } from "react";
import { X, ShieldCheck, Sparkles } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { MONTHS, evaluateAll, formatKpi } from "@/lib/indicadores/catalog";
import { Button, StatePill, TrendChart } from "@/components/ui/primitives";

const SQL: Record<string, { query: string; result: string }> = {
  consent_active_rate: {
    query: `SELECT count(*) FILTER (WHERE c.status = 'A') * 100.0
       / NULLIF(count(*), 0)            AS consent_active_rate,
       count(*)                          AS total,
       count(*) FILTER (WHERE c.status <> 'A') AS vencidos
FROM   demo.core_consent c
WHERE  c.is_deleted = false;`,
    result: "consent_active_rate = 71.8 · total = 412 · vencidos = 116",
  },
  compliance_global: {
    query: `SELECT round(avg(compliance), 1) AS compliance_global
FROM (
  SELECT compliance FROM demo.core_gaprequirement      WHERE is_deleted = false
  UNION ALL
  SELECT compliance FROM demo.core_gapannexaassessment WHERE is_deleted = false
                                                          AND is_applicable
) t;`,
    result: "compliance_global = 63.4 · 69 requisitos + 118 controles aplicables",
  },
};

const ALL = evaluateAll();

export function EvidenceDrawer() {
  const { evidenceOpen, openEvidence, run } = useAgent();

  useEffect(() => {
    if (!evidenceOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openEvidence(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [evidenceOpen, openEvidence]);

  if (!evidenceOpen) return null;
  const k = ALL.find((x) => x.key === evidenceOpen);
  if (!k) return null;
  const sql = SQL[k.key] ?? {
    query: `-- ${k.name}\nSELECT ...\nFROM   demo.${k.source.split(" ")[0]}\nWHERE  is_deleted = false;`,
    result: `${k.key} = ${k.value}`,
  };
  const fmt = (v: number) => formatKpi(v, k.unit);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/25" onClick={() => openEvidence(null)}>
      <aside
        role="dialog"
        aria-label={`Detalle de ${k.name}`}
        onClick={(e) => e.stopPropagation()}
        className="rise flex h-full w-full max-w-[540px] flex-col overflow-y-auto border-l border-line bg-surface shadow-xl"
      >
        <div className="flex items-start gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11.5px] text-faint">{k.key}</div>
            <h2 className="text-[17px] font-semibold tracking-tight">{k.name}</h2>
          </div>
          <button onClick={() => openEvidence(null)} aria-label="Cerrar" className="grid h-8 w-8 place-items-center rounded-lg text-dim hover:bg-subtle hover:text-ink">
            <X size={17} />
          </button>
        </div>

        <div className="space-y-6 px-6 py-5">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <div className="text-[32px] font-semibold leading-none tabular-nums tracking-tight">{fmt(k.value)}</div>
              <div className="mt-1.5 text-[12.5px] text-dim">
                Meta {(k.lowerIsBetter ? "≤ " : "≥ ") + fmt(k.target)} · alerta {fmt(k.warning)}
              </div>
            </div>
            <div className="pb-1">
              <StatePill state={k.state} />
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-[13px] font-semibold">Últimos 6 meses</h3>
            <TrendChart values={k.history} labels={MONTHS} target={k.target} warning={k.warning} format={fmt} lowerIsBetter={k.lowerIsBetter} />
          </section>

          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[12.5px]">
            <dt className="text-faint">Tabla del PIMS</dt>
            <dd className="font-mono text-[12px] text-ink">{k.source}</dd>
            <dt className="text-faint">Requisito</dt>
            <dd className="text-ink">{k.control}</dd>
          </dl>

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Evidencia: consulta de solo lectura</h3>
              <span className="text-[11px] text-faint">02/12/2026 10:14 · 88 ms</span>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-line bg-code p-3.5 font-mono text-[11.5px] leading-relaxed text-ink">{sql.query}</pre>
            <div className="rounded-lg bg-subtle px-3 py-2 font-mono text-[11.5px] text-dim">→ {sql.result}</div>
          </section>

          <p className="flex gap-2 text-[12.5px] leading-relaxed text-dim">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-ok" />
            El modelo de IA solo recibió conteos agregados. Ningún nombre, DNI ni correo salió de la base de datos (Anexo 05, minimización).
          </p>

          <Button
            variant="outline"
            onClick={() => {
              openEvidence(null);
              run(`Explica por qué «${k.name}» está en ${fmt(k.value)} y qué recomiendas`);
            }}
          >
            <Sparkles size={14} className="text-ai" /> Pedir explicación al agente
          </Button>
        </div>
      </aside>
    </div>
  );
}
