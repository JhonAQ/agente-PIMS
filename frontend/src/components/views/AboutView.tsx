"use client";

import { useEffect, useState } from "react";
import { Eye, Gauge, Brain, PenLine, ShieldCheck, RotateCcw } from "lucide-react";
import { Button, ConfirmDialog, PageHeader, Tag } from "@/components/ui/primitives";
import { useAgent } from "@/components/agent/AgentProvider";

const CYCLE = [
  { icon: Eye, title: "Percibe", text: "Lee los módulos del PIMS con un rol de solo lectura" },
  { icon: Gauge, title: "Mide", text: "Calcula los 20 indicadores con SQL determinista" },
  { icon: Brain, title: "Razona", text: "Claude busca causas y tendencias con datos sin PII" },
  { icon: PenLine, title: "Propone", text: "Redacta informes y medidas correctivas" },
  { icon: ShieldCheck, title: "Actúa", text: "Escribe en el PIMS solo tras aprobación humana" },
];

const TOOLS: { name: string; does: string; kind: "lectura" | "borrador" | "escritura" }[] = [
  { name: "gestitel_indicadores", does: "Lee en vivo los indicadores de GESTITEL por su API REST", kind: "lectura" },
  { name: "gestitel_registros", does: "Lee registros de GESTITEL sin datos personales para hallar la causa", kind: "lectura" },
  { name: "consultar_indicadores", does: "Calcula los 20 KPIs y los compara con su meta", kind: "lectura" },
  { name: "detalle_indicador", does: "Muestra qué registros explican un valor", kind: "lectura" },
  { name: "ver_tendencia", does: "Evolución mensual y proyección", kind: "lectura" },
  { name: "cruzar_indicadores", does: "Relaciona dos módulos (incidentes × capacitación)", kind: "lectura" },
  { name: "simular_escenario", does: "Calcula «¿qué pasa si…?»", kind: "lectura" },
  { name: "consultar_medidas_correctivas", does: "Revisa qué medidas están abiertas y si funcionaron", kind: "lectura" },
  { name: "rellenar_plantilla", does: "Redacta las secciones de una plantilla con los datos", kind: "borrador" },
  { name: "proponer_medida_correctiva", does: "Deja una propuesta; una persona la aprueba y avisa al Grupo 6", kind: "escritura" },
];

const TABLES = ["core_dashboardtarget", "core_dashboardsnapshot", "core_riskevaluation", "core_gapannexaassessment", "core_gaprequirement", "core_document", "core_arcorequest", "core_consent", "core_incident", "core_trainingassignment", "core_securitylog"];

const PEERS = [
  { g: "G1", name: "Riesgos", rel: "lee" },
  { g: "G2", name: "Gestión de documentos", rel: "lee" },
  { g: "G3", name: "Auditoría", rel: "lee" },
  { g: "G5", name: "Datos y procesos", rel: "lee" },
  { g: "G7", name: "Consentimiento", rel: "lee" },
  { g: "G6", name: "Acciones correctivas", rel: "envía" },
];

/** Botón para volver la demostración a su estado inicial (solo si DEMO_RESET=true en el servidor) */
function ResetDemo() {
  const { org } = useAgent();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    fetch("/api/demo")
      .then((r) => r.json())
      .then((d) => setEnabled(!!d.enabled))
      .catch(() => {});
  }, []);
  if (!enabled) return null;
  const run = async () => {
    setBusy(true);
    setError("");
    try {
      const d = await (await fetch("/api/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ who: `${org.people.dpo} · DPO` }) })).json();
      if (d.ok) window.location.reload();
      else setError("No se pudo reiniciar. Revisa la conexión con el PIMS.");
    } catch {
      setError("Sin conexión con el servidor.");
    }
    setBusy(false);
  };
  return (
    <section className="space-y-2 rounded-lg border border-line px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[14px] font-semibold">Demostración</h2>
          <p className="text-[13px] text-dim">Vuelve todo al estado inicial: medidas, documentos, bitácora, plantillas subidas y la foto del mes. La organización y los datos del PIMS no cambian.</p>
        </div>
        <Button variant="outline" onClick={() => setOpen(true)} disabled={busy}>
          <RotateCcw size={15} /> {busy ? "Reiniciando…" : "Reiniciar demostración"}
        </Button>
      </div>
      {error && <p className="text-[13px] text-crit-ink">{error}</p>}
      <ConfirmDialog open={open} title="Reiniciar demostración" confirmLabel="Reiniciar" onConfirm={run} onClose={() => setOpen(false)}>
        Se borrarán las medidas aprobadas o propuestas, los documentos redactados, la bitácora, las plantillas subidas y la foto de este mes. Afecta a todos los que usan esta base. La página se recargará.
      </ConfirmDialog>
    </section>
  );
}

export function AboutView() {
  const { log } = useAgent();
  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-10 px-5 py-8 sm:px-10">
      <PageHeader
        title="Acerca del agente"
        desc="Objetivo: medir el desempeño del PIMS, explicar por qué cambia y preparar las decisiones de la alta dirección. Estos son sus datos, sus herramientas y sus límites."
      />

      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold">Ciclo de trabajo</h2>
        <ol className="card grid divide-y divide-line sm:grid-cols-5 sm:divide-x sm:divide-y-0" aria-label="Ciclo de trabajo del agente">
          {CYCLE.map((c, i) => {
            const Icon = c.icon;
            return (
              <li key={c.title} className="flex flex-col gap-1.5 p-4">
                <div className="flex items-center gap-2">
                  <Icon size={15} className="text-accent" />
                  <span className="text-[13.5px] font-semibold">
                    <span className="text-faint">{i + 1}.</span> {c.title}
                  </span>
                </div>
                <p className="text-[12.5px] leading-relaxed text-dim">{c.text}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="space-y-3">
          <h2 className="text-[14px] font-semibold">Herramientas</h2>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-[13px]">
              <tbody>
                {TOOLS.map((t) => (
                  <tr key={t.name} className="border-b border-line last:border-0">
                    <td className="py-2.5 pl-4 pr-3 font-mono text-[12px] text-ink">{t.name}</td>
                    <td className="py-2.5 pr-3 text-dim">{t.does}</td>
                    <td className="py-2.5 pr-4 text-right">
                      <Tag tone={t.kind === "escritura" ? "warn" : t.kind === "borrador" ? "ai" : "default"}>{t.kind === "escritura" ? "requiere aprobación" : t.kind}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-[14px] font-semibold">Datos que lee del PIMS</h2>
            <div className="card space-y-3 p-4">
              <div className="flex flex-wrap gap-1.5">
                {TABLES.map((t) => (
                  <span key={t} className="rounded-md bg-subtle px-2 py-0.5 font-mono text-[11px] text-dim">
                    {t}
                  </span>
                ))}
              </div>
              <p className="text-[12.5px] leading-relaxed text-dim">
                Usuario de base de datos de solo lectura (agente_ro), sin permiso sobre las columnas con datos personales. Lo que escribe tu pregunta también se enmascara antes de llegar al modelo (Anexo 05). La foto mensual en core_dashboardsnapshot la guarda el DPO desde Indicadores.
              </p>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="text-[14px] font-semibold">Normas que cubre</h2>
            <div className="card space-y-2 p-4 text-[12.5px] leading-relaxed text-dim">
              <p>
                <span className="font-medium text-ink">ISO/IEC 27701:2025</span> · 6.2 objetivos de privacidad · 9.1 seguimiento y medición · 9.3 revisión por la dirección · 10.2 no conformidad y acción correctiva
              </p>
              <p>
                <span className="font-medium text-ink">Ley N.° 29733</span> y su Reglamento · criterio legal peruano complementario
              </p>
            </div>
          </section>
          <section className="space-y-3">
            <h2 className="text-[14px] font-semibold">Relación con los otros agentes</h2>
            <ul className="card divide-y divide-line text-[12.5px]">
              {PEERS.map((p) => (
                <li key={p.g} className="flex items-center gap-3 px-4 py-2">
                  <span className="w-7 font-mono text-[11.5px] text-faint">{p.g}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{p.name}</span>
                  <span className={p.rel === "envía" ? "font-medium text-accent" : "text-faint"}>{p.rel === "envía" ? "le envía medidas" : "lee sus datos"}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <ResetDemo />

      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold">Bitácora</h2>
        <p className="text-[13.5px] text-dim">Todo lo que el agente hizo y todo lo que una persona aprobó o rechazó.</p>
        <table className="w-full border-collapse text-[14px]">
          <tbody>
            {log.map((e, i) => (
              <tr key={i} className="border-t border-line">
                <td className="w-[150px] py-2.5 pr-4 tabular-nums text-faint">{e.when}</td>
                <td className="py-2.5 pr-4">{e.what}</td>
                <td className="py-2.5 text-right text-[13px] text-dim">{e.who}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
