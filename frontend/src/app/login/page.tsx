"use client";

import { useState } from "react";

export default function LoginPage() {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user, pass }) }).catch(() => null);
    if (r?.ok) return window.location.replace("/");
    setBusy(false);
    setError(r ? "Usuario o contraseña incorrectos." : "No se pudo conectar. Intenta de nuevo.");
  };

  const field = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-[14px] outline-none focus:border-ai focus:ring-2 focus:ring-ai/20";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-rail px-5">
      <form onSubmit={submit} className="w-full max-w-[340px] space-y-5 rounded-xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-center gap-2.5">
          <svg width="30" height="30" viewBox="0 0 26 26" aria-hidden="true">
            <rect width="26" height="26" rx="6" fill="#6d4fd8" />
            <path d="M7 18v-4M11 18V8M15 18v-6M19 18v-9" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
          <div className="leading-tight">
            <div className="text-[15px] font-semibold">Indicadores PIMS</div>
            <div className="text-[12px] text-faint">UNSA · Grupo 8</div>
          </div>
        </div>
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-[13px] font-medium">Usuario</span>
            <input className={field} value={user} onChange={(e) => setUser(e.target.value)} autoComplete="username" autoFocus required />
          </label>
          <label className="block space-y-1">
            <span className="text-[13px] font-medium">Contraseña</span>
            <input className={field} type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="current-password" required />
          </label>
        </div>
        {error && <p className="text-[13px] text-crit" role="alert">{error}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-ai py-2 text-[14px] font-medium text-white hover:opacity-90 disabled:opacity-60">
          {busy ? "Ingresando…" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
