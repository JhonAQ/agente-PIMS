"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { CircleCheck, TriangleAlert, OctagonAlert, Moon, Sun } from "lucide-react";
import type { KpiState } from "@/lib/indicadores/catalog";

/* Estado de un indicador: siempre punto + icono + texto, nunca solo color */
export const STATE_META: Record<KpiState, { label: string; ink: string; soft: string; dot: string; icon: React.ElementType; color: string }> = {
  ok: { label: "En meta", ink: "text-ok-ink", soft: "bg-ok/10", dot: "text-ok", icon: CircleCheck, color: "var(--ok)" },
  warn: { label: "Alerta", ink: "text-warn-ink", soft: "bg-warn/12", dot: "text-warn", icon: TriangleAlert, color: "var(--warn)" },
  crit: { label: "Crítico", ink: "text-crit-ink", soft: "bg-crit/10", dot: "text-crit", icon: OctagonAlert, color: "var(--crit)" },
};

export function StatePill({ state, children }: { state: KpiState; children?: React.ReactNode }) {
  const m = STATE_META[state];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium ${m.ink}`}>
      <span className={`dot ${m.dot}`} aria-hidden="true" />
      {children ?? m.label}
    </span>
  );
}

export function Tag({ children, tone = "default", className = "" }: { children: React.ReactNode; tone?: "default" | "accent" | "ai" | "warn" | "ok" | "muted"; className?: string }) {
  const tones = {
    default: "border-line-strong text-dim",
    muted: "border-line text-faint",
    accent: "border-accent/30 text-accent",
    ai: "border-ai/30 text-ai",
    warn: "border-warn/40 text-warn-ink",
    ok: "border-ok/40 text-ok-ink",
  };
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-px text-[12px] font-medium ${tones[tone]} ${className}`}>{children}</span>;
}

/** Diálogo de confirmación en el mismo lugar: la aprobación humana no saca al usuario de su pantalla */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/30 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="rise w-full max-w-[440px] rounded-xl border border-line bg-surface p-5 shadow-2xl">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        <div className="mt-2 text-[14px] leading-relaxed text-dim">{children}</div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            autoFocus
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Button({
  children,
  variant = "ghost",
  size = "md",
  className = "",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline"; size?: "sm" | "md" }) {
  const v = {
    primary: "bg-primary text-primary-ink font-medium hover:bg-primary-hover",
    outline: "bg-surface text-ink font-medium border border-line-strong hover:bg-subtle",
    ghost: "text-dim font-medium hover:text-ink hover:bg-subtle",
  };
  const s = { sm: "h-8 px-3 text-[13px] gap-1.5", md: "h-9 px-3.5 text-[14px] gap-2" };
  return (
    <button {...rest} className={`inline-flex items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${v[variant]} ${s[size]} ${className}`}>
      {children}
    </button>
  );
}

/** Minigráfica neutra: la línea va en tinta tenue y solo el último punto lleva el color del estado */
export function Sparkline({ values, state, width = 96, height = 28 }: { values: number[]; state: KpiState; width?: number; height?: number }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 4;
  const pts = values.map((v, i) => [pad + (i * (width - pad * 2)) / (values.length - 1), pad + (1 - (v - min) / span) * (height - pad * 2)] as const);
  const line = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="overflow-visible">
      <polyline points={line} fill="none" stroke="var(--faint)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="3.5" fill={STATE_META[state].color} stroke="var(--surface)" strokeWidth="1.5" />
    </svg>
  );
}

/** Tendencia mensual con línea de meta y tooltip por mes */
export function TrendChart({
  values,
  labels,
  target,
  warning,
  format,
  lowerIsBetter,
}: {
  values: number[];
  labels: string[];
  target: number;
  warning: number;
  format: (v: number) => string;
  lowerIsBetter: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 440;
  const H = 190;
  const m = { t: 14, r: 64, b: 26, l: 40 };
  const all = [...values, target, warning];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const padv = (hi - lo) * 0.15 || 1;
  lo = Math.max(0, lo - padv);
  hi = hi + padv;
  const x = (i: number) => m.l + (i * (W - m.l - m.r)) / (values.length - 1);
  const y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const ticks = [lo, (lo + hi) / 2, hi];
  const path = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const i = hover ?? values.length - 1;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Tendencia de ${labels[0]} a ${labels[labels.length - 1]}: ${values.map(format).join(", ")}. Meta ${format(target)}.`}>
        {ticks.map((t, k) => (
          <g key={k}>
            <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={m.l - 8} y={y(t) + 3.5} textAnchor="end" fontSize="10.5" fill="var(--faint)" className="tabular-nums">
              {format(t)}
            </text>
          </g>
        ))}
        {/* Meta y umbral de alerta */}
        <line x1={m.l} x2={W - m.r} y1={y(target)} y2={y(target)} stroke="var(--ok)" strokeWidth="1.5" strokeDasharray="4 4" />
        <text x={W - m.r + 6} y={y(target) + 3.5} fontSize="10.5" fill="var(--dim)">
          meta
        </text>
        <line x1={m.l} x2={W - m.r} y1={y(warning)} y2={y(warning)} stroke="var(--warn)" strokeWidth="1.5" strokeDasharray="2 4" />
        <text x={W - m.r + 6} y={y(warning) + 3.5} fontSize="10.5" fill="var(--dim)">
          {lowerIsBetter ? "máx. alerta" : "mín. alerta"}
        </text>
        {labels.map((l, k) => (
          <text key={l} x={x(k)} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--faint)">
            {l}
          </text>
        ))}
        {hover !== null && <line x1={x(i)} x2={x(i)} y1={m.t} y2={H - m.b} stroke="var(--line-strong)" strokeWidth="1" />}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {values.map((v, k) => (
          <circle key={k} cx={x(k)} cy={y(v)} r={k === i ? 4.5 : 2.5} fill={k === i ? "var(--accent)" : "var(--surface)"} stroke="var(--accent)" strokeWidth="1.5" />
        ))}
        {/* Zonas de captura del puntero, más anchas que la marca */}
        {values.map((_, k) => (
          <rect
            key={k}
            x={x(k) - (W - m.l - m.r) / (values.length - 1) / 2}
            y={0}
            width={(W - m.l - m.r) / (values.length - 1)}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(k)}
            onMouseLeave={() => setHover(null)}
          />
        ))}
      </svg>
      <div
        className="pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-surface px-2 py-1 text-[11.5px] shadow-sm"
        style={{ left: `${Math.min(84, Math.max(16, (x(i) / W) * 100))}%`, top: -6 }}
      >
        <span className="text-faint">{labels[i]}</span> <span className="font-semibold tabular-nums text-ink">{format(values[i])}</span>
      </div>
    </div>
  );
}

export function PageHeader({ title, desc, right }: { title: string; desc?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h1 className="text-balance text-[24px] font-semibold tracking-tight text-ink">{title}</h1>
        {desc && <p className="max-w-[70ch] text-[14px] leading-relaxed text-dim">{desc}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

function subscribeTheme(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, () => document.documentElement.classList.contains("dark"), () => false);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("tema", next ? "oscuro" : "claro");
    } catch {}
  };
  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
      title={dark ? "Modo claro" : "Modo oscuro"}
      className="grid h-8 w-8 place-items-center rounded-lg text-dim transition-colors hover:bg-subtle hover:text-ink"
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
