"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// Puntero simulado del agente, como el de otra persona trabajando en el mismo documento (Figma, Google Docs).
// Busca dónde está trabajando el agente (el cursor que escribe, la fila de tabla que llena o la sección que espera)
// y se desliza hasta allí con un pequeño vaivén. No captura clics.

function target(): { x: number; y: number } | null {
  const el =
    document.querySelector<HTMLElement>(".sheet-page [data-agent-focus='1']") ??
    document.querySelector<HTMLElement>(".sheet-page .agent-cursor") ??
    document.querySelector<HTMLElement>(".sheet-page .doc-agent.live");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (el.tagName === "TR") return { x: r.left + r.width * 0.62, y: r.top + r.height * 0.6 };
  if (el.classList.contains("doc-agent")) return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
  // Junto al cursor de texto, un poco abajo y a la derecha, como la mano de quien escribe
  return { x: r.right + 14, y: r.bottom + 10 };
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
        const wob = reduce ? 0 : 1;
        const gx = Math.min(b.right - 140, Math.max(b.left + 8, goal.x + wob * Math.sin(now / 520) * 5));
        const gy = Math.min(b.bottom - 28, Math.max(b.top + 8, goal.y + wob * Math.cos(now / 690) * 4));
        if (x < 0) {
          // Entra desde el borde derecho del documento
          x = b.right - 160;
          y = b.top + 120;
        }
        const k = reduce ? 1 : 0.09;
        x += (gx - x) * k;
        y += (gy - y) * k;
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        el.style.opacity = "1";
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
