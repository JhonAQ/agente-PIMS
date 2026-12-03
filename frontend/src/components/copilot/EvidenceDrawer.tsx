"use client";

import { useEffect } from "react";
import { X, ShieldCheck, Sparkles } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { formatKpi } from "@/lib/indicadores/catalog";
import { KPI_SQL } from "@/lib/indicadores/sql";
import { Button, StatePill, TrendChart } from "@/components/ui/primitives";

/** Quita la sangría común para mostrar la consulta */
const dedent = (sql: string) => sql.split("\n").map((l) => l.trim()).join("\n       ");

export function EvidenceDrawer() {
  const { evidenceOpen, openEvidence, run, kpis: ALL, months, dataSource } = useAgent();

  useEffect(() => {
    if (!evidenceOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && openEvidence(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [evidenceOpen, openEvidence]);

  if (!evidenceOpen) return null;
  const k = ALL.find((x) => x.key === evidenceOpen);
  if (!k) return null;
  const def = KPI_SQL[k.key];
  const sql = {
    query: `-- ${def.explain}\nSELECT round((\n       ${dedent(def.sql)}\n       )::numeric, ${def.decimals}) AS ${k.key};`,
    result: `${k.key} = ${k.value}`,
  };
  const when = dataSource.computedAt ? new Date(dataSource.computedAt).toLocaleString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "") : "";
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
            <TrendChart values={k.history} labels={months} target={k.target} warning={k.warning} format={fmt} lowerIsBetter={k.lowerIsBetter} />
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
              <span className="text-[11px] text-faint">{dataSource.source === "pims" ? `rol agente_ro · ${when}${dataSource.ms ? ` · ${dataSource.ms} ms (los 20)` : ""}` : "sin conexión: valor de demostración"}</span>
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
