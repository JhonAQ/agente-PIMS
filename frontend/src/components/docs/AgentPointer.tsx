"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// Puntero simulado del agente, como el de otra persona trabajando en el mismo documento (Figma, Google Docs).
// Busca dónde está trabajando el agente (el cursor que escribe, la fila de tabla que llena o la sección que espera)
// y se desliza hasta allí con un pequeño vaivén. No captura clics.

function target(): { x: number; y: number } | null {
  // Llenando una tabla: baja fila por fila. Si no, queda quieto en el margen derecho de la sección en curso,
  // como la mano de alguien que escribe con el teclado.
  const row = document.querySelector<HTMLElement>(".sheet-page tr[data-agent-focus='1']");
  if (row) {
    const r = row.getBoundingClientRect();
    return { x: r.left + r.width * 0.62, y: r.top + r.height * 0.55 };
  }
  const block = document.querySelector<HTMLElement>(".sheet-page .doc-agent.live");
  if (!block) return null;
  const r = block.getBoundingClientRect();
  return { x: r.right + 16, y: r.top + Math.min(26, r.height * 0.5) };
}

export function AgentPointer({ active }: { active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Se monta en <body>: dentro de la vista, un ancestro con animación rompería position: fixed
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    const box = document.getElementById("main-scroll");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = -1;
    let y = -1;
    let raf = 0;
    let goal: { x: number; y: number } | null = null;
    const tick = (now: number) => {
      const t = target();
      if (t) goal = t;
      if (goal) {
        const b = box?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight, left: 0, right: innerWidth };
        // Fuera de la vista: el puntero se oculta en vez de quedarse pegado al borde
        const visible = goal.y > b.top + 4 && goal.y < b.bottom - 24;
        const wob = reduce ? 0 : 1;
        const gx = Math.min(b.right - 120, goal.x + wob * Math.sin(now / 900) * 4);
        const gy = goal.y + wob * Math.cos(now / 1150) * 3;
        if (x < 0) {
          x = gx + 60;
          y = gy + (box?.scrollTop ?? 0) - 30;
        }
        // Se mueve en coordenadas del documento: al desplazar la vista viaja con el papel, sin quedarse atrás
        const sc = box?.scrollTop ?? 0;
        const k = reduce ? 1 : 0.08;
        x += (gx - x) * k;
        y += (gy + sc - y) * k;
        el.style.transform = `translate3d(${x}px, ${y - sc}px, 0)`;
        el.style.opacity = visible ? "1" : "0";
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.style.opacity = "0";
    };
  }, [active, mounted]);

  if (!mounted) return null;
  return createPortal(
    <div
      ref={ref}
      className="agent-pointer no-print"
      aria-hidden="true"
      style={{ position: "fixed", left: 0, top: 0, zIndex: 30, pointerEvents: "none", opacity: 0, transition: "opacity .35s", willChange: "transform", display: "flex", alignItems: "flex-start", filter: "drop-shadow(0 2px 4px rgba(40,20,90,.25))" }}
    >
      <svg width="18" height="20" viewBox="0 0 18 20" fill="none">
        <path d="M1.5 1.5 L16 9.2 L9.4 10.6 L6.3 17.6 Z" fill="#6d4fd8" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <span
        style={{ margin: "15px 0 0 -3px", padding: "2px 7px 3px", borderRadius: "3px 8px 8px 8px", background: "#6d4fd8", color: "#fff", font: "600 11px/1.3 ui-sans-serif, system-ui, sans-serif", whiteSpace: "nowrap" }}
      >
        Agente PIMS
      </span>
    </div>,
    document.body,
  );
}
