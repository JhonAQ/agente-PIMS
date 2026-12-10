import "server-only";

// Cliente de la API REST de GESTITEL (el PIMS del curso, unsa.27k.pe). Es la fuente común de todos los agentes
// del macrogrupo B: cada agente lee y escribe ahí. El Agente de Indicadores (G8) SOLO LEE.
// Minimización (Anexo 05): cada recurso pasa por una lista blanca de campos; nombres, DNI, correos y teléfonos
// de titulares o del personal nunca salen de este archivo hacia el modelo.

const BASE = (process.env.GESTITEL_URL || "https://unsa.27k.pe").replace(/\/$/, "");

export const hasGestitel = () => Boolean(process.env.GESTITEL_USER && process.env.GESTITEL_PASSWORD);

let token: { access: string; refresh: string; at: number } | null = null;

async function login() {
  const r = await fetch(`${BASE}/business/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: process.env.GESTITEL_USER, password: process.env.GESTITEL_PASSWORD }),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`GESTITEL rechazó el inicio de sesión (HTTP ${r.status})`);
  const d = await r.json();
  token = { access: d.access, refresh: d.refresh, at: Date.now() };
}

async function get(path: string, retry = true): Promise<unknown> {
  if (!token || Date.now() - token.at > 4 * 60_000) await login();
  const r = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token!.access}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (r.status === 401 && retry) {
    token = null;
    return get(path, false);
  }
  if (r.status === 403) throw new Error("La cuenta del agente no tiene permiso de lectura sobre ese módulo de GESTITEL");
  if (!r.ok) throw new Error(`GESTITEL respondió HTTP ${r.status}`);
  return r.json();
}

/** Recorre todas las páginas de un listado DRF */
async function getAll(path: string, max = 20): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = [];
  let next: string | null = path;
  for (let i = 0; next && i < max; i++) {
    const d = (await get(next)) as { results?: Record<string, unknown>[]; next?: string | null } | Record<string, unknown>[];
    if (Array.isArray(d)) return d;
    out.push(...(d.results ?? []));
    next = d.next ?? null;
  }
  return out;
}

// ---------- Indicadores que calcula GESTITEL ----------

export const DASH_TABS = { riesgo: "risk", cumplimiento: "compliance", privacidad: "privacy" } as const;

export interface GKpi {
  key: string;
  label: string;
  domain: string;
  value: number | null;
  unit: string;
  direction: "up" | "down";
  target: number | null;
  warning: number | null;
  status: "green" | "amber" | "red" | string;
  caption: string;
  numerator: number | null;
  denominator: number | null;
}

export async function gestitelKpis(dominio: keyof typeof DASH_TABS | "todos" = "todos") {
  const t = Date.now();
  const tabs = dominio === "todos" ? Object.values(DASH_TABS) : [DASH_TABS[dominio]];
  const dashes = (await Promise.all(tabs.map((tab) => get(`/api/dashboard/?tab=${tab}`)))) as {
    generated_at: string;
    kpis: (GKpi & { domain_label: string })[];
    semaphores?: { key: string; label: string; status: string; detail: string }[];
  }[];
  const kpis = dashes.flatMap((d) => d.kpis.map((k) => ({ ...k, domain: k.domain_label ?? k.domain })));
  const semaforos = (dashes[0]?.semaphores ?? []).filter((s) => tabs.includes(s.key as never));
  return { kpis, semaforos, generado: dashes[0]?.generated_at, ms: Date.now() - t };
}

// ---------- Registros (minimizados) ----------

const pick = (o: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== "").map((k) => [k, o[k]]));
const day = (s: unknown) => (typeof s === "string" ? s.slice(0, 10) : s);
/** "Ing. X <x@unsa.edu.pe> — Oficina Y" → "Oficina Y" (se queda solo el cargo u oficina) */
const office = (s: unknown) => {
  if (typeof s !== "string") return undefined;
  const parts = s.split(/\s+—\s+/);
  return parts.length > 1 ? parts[parts.length - 1] : /^(Ing|Lic|Dr|Dra|CPC|Mg|Abog)\.?\s/.test(s) ? "(persona, se omite)" : s;
};

const L = {
  audit_status: { P: "Planificada", R: "En curso", C: "Cerrada" },
  audit_type: { I: "Interna", E: "Externa" },
  finding: { N: "No conformidad", O: "Observación", M: "Oportunidad de mejora" },
  doc_status: { B: "Borrador", R: "En revisión", V: "Vigente", O: "Obsoleto" },
} as const;
const lab = (m: Record<string, string>, v: unknown) => (typeof v === "string" && m[v]) || v;

type Rec = Record<string, unknown>;
interface Recurso {
  path: string;
  titulo: string;
  fila: (r: Rec) => Rec;
  /** Campos por los que se agrupan los conteos */
  agrupar: string[];
}

export const RECURSOS: Record<string, Recurso> = {
  auditorias: {
    path: "/api/audits/",
    titulo: "Auditorías",
    agrupar: ["estado", "tipo"],
    fila: (r) => {
      const findings = (Array.isArray(r.findings) ? r.findings : []) as Rec[];
      const acciones: Rec[] = findings.flatMap((f) => ((f.actions as Rec[]) ?? []).map((a): Rec => ({ ...a, hallazgo: f.classification })));
      const vencidas = acciones.filter((a) => a.is_overdue && !a.closed_at);
      return {
        codigo: r.audit_code,
        nombre: r.name,
        tipo: lab(L.audit_type, r.audit_type),
        estado: lab(L.audit_status, r.audit_status ?? r.status),
        avance: `${r.progress}%`,
        inicio: r.start_date,
        fin: r.end_date,
        areas: r.involved_areas,
        hallazgos: findings.length,
        no_conformidades: findings.filter((f) => f.classification === "N").length,
        acciones: acciones.length,
        acciones_vencidas: vencidas.length,
        vencidas_por_oficina: vencidas.reduce<Record<string, number>>((c, a) => {
          const o = office(a.responsible) ?? "sin responsable";
          c[o] = (c[o] ?? 0) + 1;
          return c;
        }, {}),
        vencidas_detalle: vencidas.slice(0, 4).map((a) => ({ accion: String(a.action_plan).slice(0, 140), responsable: office(a.responsible), vence: a.due_date, avance: `${a.progress}%` })),
      };
    },
  },
  solicitudes_arco: {
    path: "/api/arcop-requests/",
    titulo: "Solicitudes ARCO-P",
    agrupar: ["derecho", "plazo", "tratamiento"],
    fila: (r) => ({
      codigo: r.case_code,
      derecho: lab({ A: "Acceso", R: "Rectificación", C: "Cancelación", O: "Oposición", P: "Portabilidad" }, r.right_type),
      tratamiento: r.treatment,
      prioridad: r.priority,
      recibida: day(r.reception_datetime),
      respondida: day(r.response_datetime),
      plazo_dias: r.sla_days,
      plazo: r.deadline_status_label ?? r.deadline_status,
    }),
  },
  consentimientos: {
    path: "/api/consents/",
    titulo: "Consentimientos",
    agrupar: ["estado", "finalidad", "aviso_privacidad"],
    fila: (r) => ({
      codigo: r.consent_code,
      finalidad: r.purpose_category,
      base_legal: r.legal_basis,
      aviso_privacidad: r.privacy_notice_version,
      estado: r.effective_status_label ?? r.effective_status,
      otorgado: day(r.granted_at),
      vence: day(r.expires_at),
    }),
  },
  incidentes: {
    path: "/api/incidents/",
    titulo: "Incidentes",
    agrupar: ["severidad", "estado", "tratamiento_afectado"],
    fila: (r) => {
      const ini = r.detection_date ?? r.incident_date;
      const dias = ini && r.resolved_date ? Math.round((Date.parse(String(r.resolved_date)) - Date.parse(String(ini))) / 864e5) : null;
      return {
        codigo: r.incident_code,
        titulo: String(r.title ?? "").slice(0, 120),
        tipo: r.incident_type,
        severidad: lab({ L: "Baja", M: "Media", H: "Alta", C: "Crítica" }, r.severity),
        estado: r.status,
        datos_personales: r.involves_personal_data,
        tratamiento_afectado: r.affected_treatment,
        detectado: r.detection_date,
        resuelto: r.resolved_date,
        dias_resolucion: dias,
        acciones: r.actions_count,
      };
    },
  },
  documentos: {
    path: "/api/documents/",
    titulo: "Documentos",
    agrupar: ["estado", "categoria", "grupo"],
    fila: (r) => ({
      codigo: r.code,
      nombre: r.name,
      grupo: String(r.code ?? "").split("-")[0],
      categoria: r.category,
      version: r.current_version,
      estado: lab(L.doc_status, r.status),
      aprobado: day(r.approved_at),
    }),
  },
  procesos: {
    path: "/api/processes/",
    titulo: "Procesos",
    agrupar: ["tipo", "estado"],
    fila: (r) => pick({ codigo: r.code, nombre: r.name, tipo: r.type, area: r.area, estado: r.status }, ["codigo", "nombre", "tipo", "area", "estado"]),
  },
  activos: {
    path: "/api/assets/",
    titulo: "Activos",
    agrupar: ["datos_personales", "valoracion"],
    fila: (r) => ({
      codigo: r.code,
      nombre: r.name,
      proceso: r.process,
      datos_personales: r.is_data_asset,
      valoracion: (r.appraisal_band as Rec | null)?.label,
      elegible_riesgo: r.risk_eligible,
    }),
  },
  riesgos: {
    path: "/api/risk-evaluations/",
    titulo: "Evaluaciones de riesgo",
    agrupar: ["severidad_residual", "estado", "privacidad"],
    fila: (r) => ({
      codigo: r.risk_code,
      amenaza: r.threat,
      vulnerabilidad: String(r.vulnerability ?? "").slice(0, 100),
      severidad_controlada: r.controlled_severity,
      severidad_residual: r.residual_severity,
      reduccion: r.reduction,
      eficaz: r.is_effective,
      estado: r.status,
      privacidad: r.is_data_privacy,
      requiere_tratamiento: r.requires_treatment,
      tratamiento_pendiente: r.pending_treatment,
      periodo: r.period_name,
    }),
  },
  brechas: {
    path: "/api/gap-requirements/",
    titulo: "Matriz de brecha (ISO 27701)",
    agrupar: ["estado", "responsable", "prioridad"],
    fila: (r) => ({
      requisito: r.requirement_code,
      tema: String(r.standard ?? "").slice(0, 80),
      nivel_actual: r.current_level,
      nivel_meta: r.target_level,
      brecha: r.gap,
      cumplimiento: r.compliance,
      estado: r.status,
      prioridad: r.priority,
      responsable: r.responsible,
      vence: r.due_date,
    }),
  },
};

export async function gestitelRecurso(nombre: string, filtro?: Record<string, string>) {
  const rec = RECURSOS[nombre];
  if (!rec) throw new Error(`Recurso desconocido: ${nombre}`);
  const t = Date.now();
  let filas = (await getAll(rec.path)).map(rec.fila);
  if (filtro) for (const [k, v] of Object.entries(filtro)) if (v) filas = filas.filter((f) => String(f[k] ?? "").toLowerCase().includes(v.toLowerCase()));
  const conteos = Object.fromEntries(
    rec.agrupar.map((g) => {
      const c: Record<string, number> = {};
      for (const f of filas) {
        const k = String(f[g] ?? "sin dato");
        c[k] = (c[k] ?? 0) + 1;
      }
      return [g, c];
    }),
  );
  return { titulo: rec.titulo, total: filas.length, conteos, filas, ms: Date.now() - t };
}
