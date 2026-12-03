"use client";

import React, { useMemo, useRef, useState } from "react";
import { ImagePlus, RotateCcw, Trash2 } from "lucide-react";
import { useAgent } from "@/components/agent/AgentProvider";
import { Cover } from "@/components/docs/DocumentSheet";
import { DEFAULT_ORG, reviewReport } from "@/lib/docs/templates";
import { buildMeta, docCode } from "@/lib/docs/meta";
import type { Organization } from "@/lib/docs/types";
import { Button, PageHeader } from "@/components/ui/primitives";

const CONFIDENTIALITY = ["Público", "Uso interno", "Confidencial", "Restringido"];

/** Convierte cualquier imagen a PNG de hasta 600 px de ancho (Word no acepta SVG sin respaldo) */
async function toPng(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("No se pudo leer la imagen"));
      i.src = url;
    });
    const w = img.naturalWidth || 600;
    const h = img.naturalHeight || 200;
    const scale = Math.min(1, 600 / w, 300 / h);
    const c = document.createElement("canvas");
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-[13px] font-medium">{label}</span>
      {children}
      {hint && <span className="block text-[12.5px] text-faint">{hint}</span>}
    </label>
  );
}

const input = "h-9 w-full rounded-md border border-line bg-canvas px-3 text-[14px] outline-none transition-colors placeholder:text-faint focus:border-accent focus:ring-2 focus:ring-accent/15";

function Section({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-line py-7 md:grid-cols-[220px_minmax(0,1fr)]">
      <div className="space-y-1">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="text-[13px] leading-relaxed text-dim">{desc}</p>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function OrganizationView() {
  const { org, setOrg, notify, kpis, actions } = useAgent();
  const [draft, setDraft] = useState<Organization>(org);
  const [saving, setSaving] = useState(false);
  const [logoError, setLogoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Si la organización cambia (por ejemplo, al cargarse de la base), el borrador se reinicia
  const [base, setBase] = useState(org);
  if (base !== org) {
    setBase(org);
    setDraft(org);
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(org);

  const set = <K extends keyof Organization>(k: K, v: Organization[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const setRole = (k: keyof Organization["roles"], v: string) => setDraft((d) => ({ ...d, roles: { ...d.roles, [k]: v } }));

  const preview = useMemo(() => {
    const def = reviewReport({ org: draft, kpis, actions });
    return { def, meta: buildMeta(def, draft, [{ date: "03/12/2026", version: "0.1", author: "Agente de Indicadores", description: "" }], "borrador") };
  }, [draft, kpis, actions]);

  const pickLogo = async (f?: File | null) => {
    setLogoError("");
    if (!f) return;
    if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(f.type)) return setLogoError("Usa una imagen PNG, JPG, SVG o WebP.");
    if (f.size > 3_000_000) return setLogoError("La imagen pesa más de 3 MB.");
    try {
      set("logo", await toPng(f));
    } catch (e) {
      setLogoError((e as Error).message);
    }
  };

  const save = async () => {
    setSaving(true);
    const where = await setOrg(draft);
    setSaving(false);
    notify(where === "pims" ? "Organización guardada en el PIMS. Las plantillas ya usan estos datos." : "Guardado en este navegador (sin conexión a la base).");
  };

  const codes = [
    { label: "Informe de revisión", kind: "RD", id: "informe-9-3" },
    { label: "Política", kind: "POL", id: "politica-4-1" },
    { label: "Medida correctiva", kind: "MC", id: "mc:MC-2026-014" },
  ].map((c) => ({ ...c, code: docCode({ ...preview.def, kind: c.kind, id: c.id }, draft) }));

  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 py-8 sm:px-10">
      <PageHeader
        title="Organización"
        desc="Datos que el agente pone en todas las plantillas: portada, encabezado de página, código del documento, cargos y firmas."
        right={
          <div className="flex gap-1.5">
            <Button variant="ghost" onClick={() => setDraft(org)} disabled={!dirty || saving}>
              Descartar
            </Button>
            <Button variant="primary" onClick={save} disabled={!dirty || saving}>
              {saving ? "Guardando…" : "Guardar cambios"}
            </Button>
          </div>
        }
      />

      <div className="mt-6 grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <Section title="Identidad" desc="Aparece en la portada y en el encabezado de cada página.">
            <Field label="Nombre de la organización">
              <input className={input} value={draft.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Nombre corto" hint="Se usa dentro del texto de los documentos.">
              <input className={input + " max-w-[220px]"} value={draft.shortName} onChange={(e) => set("shortName", e.target.value)} />
            </Field>
            <div className="space-y-1.5">
              <span className="block text-[13px] font-medium">Logo</span>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pickLogo(e.dataTransfer.files?.[0]);
                }}
                className="flex items-center gap-4 rounded-lg border border-dashed border-line-strong p-4"
              >
                <div className="grid h-16 w-28 shrink-0 place-items-center rounded-md bg-subtle">
                  {draft.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={draft.logo} alt="Logo actual" className="max-h-14 max-w-24 object-contain" />
                  ) : (
                    <span className="text-[12px] text-faint">Sin logo</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-[13px] text-dim">Arrastra una imagen aquí o elígela. Se convierte a PNG para que también salga en Word.</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                      <ImagePlus size={14} /> {draft.logo ? "Cambiar logo" : "Subir logo"}
                    </Button>
                    {draft.logo && (
                      <Button variant="ghost" size="sm" onClick={() => set("logo", "")}>
                        <Trash2 size={14} /> Quitar
                      </Button>
                    )}
                  </div>
                  {logoError && <p className="text-[12.5px] text-crit-ink">{logoError}</p>}
                </div>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden" onChange={(e) => pickLogo(e.target.files?.[0])} />
              </div>
            </div>
          </Section>

          <Section title="Codificación de documentos" desc="Sistema de codificación de la organización, como pide la plantilla del curso.">
            <Field label="Patrón del código" hint="Usa {tipo}, {año} y {n}. Ejemplo: PIMS-{tipo}-{año}-{n}">
              <input className={input + " font-mono text-[13px]"} value={draft.codePattern} onChange={(e) => set("codePattern", e.target.value)} />
            </Field>
            <ul className="divide-y divide-line rounded-lg border border-line text-[13px]">
              {codes.map((c) => (
                <li key={c.kind} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="text-dim">{c.label}</span>
                  <span className="font-mono text-[12.5px]">{c.code}</span>
                </li>
              ))}
            </ul>
            <Field label="Nivel de confidencialidad por defecto">
              <select className={input + " max-w-[220px]"} value={draft.confidentiality} onChange={(e) => set("confidentiality", e.target.value)}>
                {CONFIDENTIALITY.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </Section>

          <Section title="Cargos y firmas" desc="Reemplazan los marcadores [cargo] y [alta dirección] de las plantillas.">
            <Field label="Alta dirección">
              <input className={input} value={draft.roles.topManagement} onChange={(e) => setRole("topManagement", e.target.value)} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Responsable del PIMS (DPO)">
                <input className={input} value={draft.roles.dpo} onChange={(e) => setRole("dpo", e.target.value)} />
              </Field>
              <Field label="Nombre de quien aprueba" hint="Firma y aprueba la versión 1.0.">
                <input className={input} value={draft.people.dpo} onChange={(e) => setDraft((d) => ({ ...d, people: { ...d.people, dpo: e.target.value } }))} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Responsable de seguridad">
                <input className={input} value={draft.roles.security} onChange={(e) => setRole("security", e.target.value)} />
              </Field>
              <Field label="Responsable de capacitación">
                <input className={input} value={draft.roles.training} onChange={(e) => setRole("training", e.target.value)} />
              </Field>
            </div>
            <button onClick={() => setDraft({ ...DEFAULT_ORG, logo: draft.logo })} className="inline-flex items-center gap-1 text-[13px] text-dim hover:text-ink">
              <RotateCcw size={13} /> Restablecer los valores de la UNSA
            </button>
          </Section>
        </div>

        <aside className="hidden xl:block">
          <div className="sticky top-6 space-y-2">
            <div className="text-[13px] font-medium">Vista previa de la portada</div>
            <div className="overflow-hidden rounded-lg border border-line bg-subtle p-3">
              <div className="sheet-page" style={{ zoom: 0.396 }}>
                <Cover def={preview.def} meta={preview.meta} org={draft} />
              </div>
            </div>
            <p className="text-[12.5px] text-faint">Así se verá en el informe de revisión y en las demás plantillas con portada.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
