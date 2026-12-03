"use client";

import { useState } from "react";
import { Camera, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { DOMAINS, formatKpi, formatNum, type EvaluatedKpi, type KpiState } from "@/lib/indicadores/catalog";
import { Button, ConfirmDialog, PageHeader, Sparkline, StatePill, STATE_META } from "@/components/ui/primitives";

const ORDER: KpiState[] = ["crit", "warn", "ok"];

function Delta({ k }: { k: EvaluatedKpi }) {
  const d = k.value - k.prev;
  if (Math.abs(d) < 0.05) return <span className="text-faint">sin cambio</span>;
  const better = k.lowerIsBetter ? d < 0 : d > 0;
  const Icon = d > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 tabular-nums ${better ? "text-ok-ink" : "text-crit-ink"}`}>
      <Icon size={14} aria-hidden="true" />
      {(d > 0 ? "+" : "") + formatNum(d)}
      <span className="sr-only">{better ? " (mejoró)" : " (empeoró)"}</span>
    </span>
  );
}

export function IndicatorsView() {
  const { openEvidence, saveSnapshot, kpis: KPIS, months } = useAgent();
  const PREV = months[months.length - 2]?.toLowerCase() ?? "mes anterior";
  const [filter, setFilter] = useState<KpiState | "all">("all");
  const [confirm, setConfirm] = useState(false);
  const visible = KPIS.filter((k) => filter === "all" || k.state === filter);

  const filters: { id: KpiState | "all"; label: string; n: number }[] = [
    { id: "all", label: "Todos", n: KPIS.length },
    ...ORDER.map((s) => ({ id: s, label: s === "crit" ? "Críticos" : s === "warn" ? "En alerta" : "En meta", n: KPIS.filter((k) => k.state === s).length })),
  ];

  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-6 px-5 py-8 sm:px-10">
      <PageHeader
        title="Indicadores"
        desc="Los 20 indicadores del PIMS, calculados desde cada módulo y comparados con su meta. Selecciona uno para ver su evolución y de dónde sale el dato."
        right={
          <Button variant="outline" onClick={() => setConfirm(true)}>
            <Camera size={15} /> Guardar foto del mes
          </Button>
        }
      />

      <div className="flex flex-wrap gap-1 border-b border-line" role="tablist" aria-label="Filtrar por estado">
        {filters.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[14px] transition-colors ${
              filter === f.id ? "border-ink font-medium text-ink" : "border-transparent text-dim hover:text-ink"
            }`}
          >
            {f.id !== "all" && <span className={`dot ${STATE_META[f.id].dot}`} />}
            {f.label}
            <span className="tabular-nums text-faint">{f.n}</span>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[14px]">
          <thead>
            <tr className="text-left text-[12.5px] text-faint">
              <th className="py-2 pr-3 font-medium">Indicador</th>
              <th className="px-3 py-2 text-right font-medium">Actual</th>
              <th className="px-3 py-2 text-right font-medium">Meta</th>
              <th className="px-3 py-2 text-right font-medium">vs. {PREV}</th>
              <th className="px-3 py-2 font-medium">Julio a diciembre</th>
              <th className="py-2 pl-3 font-medium">Estado</th>
            </tr>
          </thead>
          {DOMAINS.map((d) => {
            const rows = visible.filter((k) => k.domain === d.id);
            if (!rows.length) return null;
            return (
              <tbody key={d.id}>
                <tr>
                  <th colSpan={6} className="pb-2 pt-6 text-left text-[13px] font-semibold text-ink">
                    {d.name}
                  </th>
                </tr>
                {rows.map((k) => (
                  <tr
                    key={k.key}
                    tabIndex={0}
                    onClick={() => openEvidence(k.key)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), openEvidence(k.key))}
                    className="cursor-pointer border-t border-line transition-colors hover:bg-subtle/70 focus-visible:bg-subtle"
                  >
                    <td className="py-3 pr-3">{k.name}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold tabular-nums">{formatKpi(k.value, k.unit)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-dim">{(k.lowerIsBetter ? "≤ " : "≥ ") + formatKpi(k.target, k.unit)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-[13.5px]">
                      <Delta k={k} />
                    </td>
                    <td className="px-3 py-3">
                      <Sparkline values={k.history} state={k.state} width={120} />
                    </td>
                    <td className="py-3 pl-3">
                      <StatePill state={k.state} />
                    </td>
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>

      <ConfirmDialog open={confirm} title="Guardar la foto de diciembre" confirmLabel="Guardar en el PIMS" onConfirm={saveSnapshot} onClose={() => setConfirm(false)}>
        Se guardarán los 20 valores de este mes en el historial del PIMS (core_dashboardsnapshot). Es un registro que no se modifica después y sirve para comparar los próximos meses.
      </ConfirmDialog>
    </div>
  );
}
