import "server-only";
import { Type, type FunctionDeclaration } from "@google/genai";
import { evaluateList, formatKpi, DOMAINS } from "@/lib/indicadores/catalog";
import { KPI_SQL } from "@/lib/indicadores/sql";
import { getKpis } from "@/lib/server/indicadores";
import { hasDb, timed } from "@/lib/server/db";
import { listActions, proposeAction } from "@/lib/server/records";
import { gestitelKpis, gestitelRecurso, hasGestitel, RECURSOS } from "@/lib/server/gestitel";
import type { AgentEvent, ToolKind } from "@/lib/agent/events";
import { sectionMs } from "@/lib/docs/fill";

// Herramientas del Agente de Indicadores. Todas las lecturas usan el rol agente_ro (solo lectura y sin
// columnas con datos personales): al modelo solo llegan conteos y agregados (Anexo 05, minimización).
// Las herramientas que escriben solo PROPONEN: una persona aprueba en la interfaz.

export interface ToolContext {
  emit: (ev: AgentEvent) => void;
  /** Secciones válidas del documento abierto (modo documento) */
  docId?: string;
  docSections?: { id: string; title: string }[];
  /** Secciones ya escritas en esta ejecución */
  filled?: Set<string>;
  /** Edición puntual de un documento ya redactado: no se reportan secciones pendientes */
  edit?: boolean;
  /** Filas de tabla que se llenan en vivo después de cada sección */
  rowsAfter?: Record<string, number>;
}

export interface ToolResult {
  /** Lo que recibe el modelo */
  data: unknown;
  /** Resumen de 1 a 3 líneas para el panel */
  lines: string[];
  ms?: number;
}

const KIND: Record<string, ToolKind> = {
  gestitel_indicadores: "read",
  gestitel_registros: "read",
  consultar_indicadores: "read",
  detalle_indicador: "read",
  ver_tendencia: "read",
  cruzar_indicadores: "read",
  simular_escenario: "read",
  consultar_medidas_correctivas: "read",
  rellenar_plantilla: "draft",
  proponer_medida_correctiva: "write",
};
export const toolKind = (name: string): ToolKind => KIND[name] ?? "read";

const KPI_KEYS = Object.keys(KPI_SQL);

export const DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "gestitel_indicadores",
    description:
      "Lee en vivo, por la API REST de GESTITEL (el PIMS común del curso, donde trabajan todos los agentes), los indicadores que calcula el propio PIMS con su meta, semáforo y explicación. Úsala primero para saber el estado ACTUAL del PIMS.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        dominio: { type: Type.STRING, enum: ["todos", "riesgo", "cumplimiento", "privacidad"] },
        estado: { type: Type.STRING, enum: ["todos", "rojo", "ambar", "verde"], description: "Filtra por semáforo" },
      },
    },
  },
  {
    name: "gestitel_registros",
    description:
      "Lee por la API de GESTITEL los registros de un módulo (los que cargan los otros grupos) y devuelve conteos agrupados y filas SIN datos personales. Sirve para encontrar la causa de un indicador: p. ej. auditorias (acciones vencidas por oficina), documentos (por estado y grupo), solicitudes_arco (plazos), incidentes (días de resolución), consentimientos, riesgos, brechas, activos, procesos.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        recurso: { type: Type.STRING, enum: Object.keys(RECURSOS) },
        campo: { type: Type.STRING, description: "Opcional: campo de la fila por el que filtrar (p. ej. estado)" },
        valor: { type: Type.STRING, description: "Opcional: texto que debe contener ese campo" },
        max_filas: { type: Type.INTEGER, description: "Filas a devolver (por defecto 15, máximo 40)" },
      },
      required: ["recurso"],
    },
  },
  {
    name: "consultar_indicadores",
    description: "Calcula en vivo los 20 indicadores del PIMS y los compara con su meta y con el mes anterior. Úsala primero para cualquier pregunta sobre el estado del PIMS.",
    parameters: {
      type: Type.OBJECT,
      properties: { estado: { type: Type.STRING, enum: ["todos", "critico", "alerta", "en_meta"], description: "Filtra por estado" } },
    },
  },
  {
    name: "detalle_indicador",
    description: "Explica cómo se calcula un indicador y lo desglosa (por área, finalidad, mes, etc.) para encontrar la causa. Solo devuelve agregados.",
    parameters: { type: Type.OBJECT, properties: { kpi: { type: Type.STRING, enum: KPI_KEYS } }, required: ["kpi"] },
  },
  {
    name: "ver_tendencia",
    description:
      "Devuelve la serie mensual de uno o más indicadores, el cambio promedio por mes y una proyección lineal. Por defecto los últimos 6 meses; el PIMS guarda fotos mensuales desde enero de 2023, así que para comparar años usa meses_atras hasta 48 (incluye el promedio de cada año).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kpis: { type: Type.ARRAY, items: { type: Type.STRING, enum: KPI_KEYS } },
        proyectar_meses: { type: Type.INTEGER, description: "Meses a proyectar (0 a 6)" },
        meses_atras: { type: Type.INTEGER, description: "Cuántos meses de historia devolver (6 a 48). 6 por defecto" },
      },
      required: ["kpis"],
    },
  },
  {
    name: "cruzar_indicadores",
    description: "Cruza datos de dos módulos del PIMS para encontrar relaciones (por ejemplo, incidentes en áreas con poca capacitación).",
    parameters: {
      type: Type.OBJECT,
      properties: { cruce: { type: Type.STRING, enum: ["incidentes_x_capacitacion", "consentimientos_x_finalidad", "documentos_vencidos_x_responsable", "arco_x_tratamiento"] } },
      required: ["cruce"],
    },
  },
  {
    name: "simular_escenario",
    description: "Simula cómo cambiaría un indicador de tasa si se corrigen N registros (por ejemplo, N capacitaciones aprobadas más o N consentimientos renovados).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kpi: { type: Type.STRING, enum: ["training_completion_rate", "consent_active_rate", "documents_current", "risk_evaluation_coverage", "data_asset_evaluation_coverage"] },
        registros: { type: Type.INTEGER, description: "Cantidad de registros que se corrigen" },
      },
      required: ["kpi", "registros"],
    },
  },
  {
    name: "consultar_medidas_correctivas",
    description: "Lista las medidas correctivas registradas (propuestas, en curso, cerradas y rechazadas) con su indicador de origen.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "rellenar_plantilla",
    description: "Escribe en el documento abierto el texto de una o más secciones de la plantilla. Usa solo los ids de sección indicados en las instrucciones.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        secciones: {
          type: Type.ARRAY,
          items: { type: Type.OBJECT, properties: { id: { type: Type.STRING }, texto: { type: Type.STRING } }, required: ["id", "texto"] },
        },
      },
      required: ["secciones"],
    },
  },
  {
    name: "proponer_medida_correctiva",
    description:
      "Propone una medida correctiva (ISO/IEC 27701 cl. 10.2) para un indicador crítico. NO la registra: queda pendiente hasta que una persona la apruebe. Si el indicador ya tiene una medida abierta, devuelve esa.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kpi: { type: Type.STRING, enum: KPI_KEYS },
        titulo: { type: Type.STRING },
        descripcion_no_conformidad: { type: Type.STRING },
        identificada_en: { type: Type.STRING, description: "Módulo o proceso donde se identificó" },
        causa: { type: Type.STRING },
        medida: { type: Type.STRING },
        responsable: { type: Type.STRING, description: "Cargo u oficina responsable, nunca el nombre de una persona" },
        fecha_limite: { type: Type.STRING, description: "dd/mm/aaaa" },
      },
      required: ["kpi", "titulo", "descripcion_no_conformidad", "causa", "medida", "responsable", "fecha_limite"],
    },
  },
];

const STATE_ES = { crit: "critico", warn: "alerta", ok: "en_meta" } as const;
const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Desgloses por indicador (solo agregados) */
const BREAKDOWN: Record<string, { label: string; sql: string }> = {
  consent_active_rate: {
    label: "por finalidad",
    sql: `SELECT * FROM (SELECT purpose_category AS finalidad, count(*) AS total,
            count(*) FILTER (WHERE status = 'A' AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())) AS vigentes,
            count(*) FILTER (WHERE status = 'E' OR (expires_at IS NOT NULL AND expires_at <= now())) AS vencidos,
            count(*) FILTER (WHERE revoked_at IS NOT NULL) AS revocados
          FROM demo.core_consent WHERE NOT is_deleted GROUP BY 1) x ORDER BY vencidos + revocados DESC`,
  },
  training_completion_rate: {
    label: "por área",
    sql: `SELECT p.area, count(*) AS asignaciones, count(*) FILTER (WHERE t.passed) AS aprobadas,
            round(100.0 * count(*) FILTER (WHERE t.passed) / count(*), 1) AS porcentaje
          FROM demo.core_trainingassignment t JOIN demo.core_userprofile p ON p.user_id = t.user_id
          WHERE t.is_mandatory GROUP BY 1 ORDER BY porcentaje`,
  },
  staff_without_training: {
    label: "por área",
    sql: `SELECT p.area, count(*) AS personas_sin_capacitacion FROM demo.auth_user u JOIN demo.core_userprofile p ON p.user_id = u.id
          WHERE u.is_active AND NOT u.is_superuser AND NOT EXISTS (SELECT 1 FROM demo.core_trainingassignment t WHERE t.user_id = u.id AND t.passed)
          GROUP BY 1 ORDER BY 2 DESC`,
  },
  training_avg_score: {
    label: "por curso",
    sql: `SELECT c.title AS curso, count(*) AS examenes, round(avg(e.score), 1) AS nota_promedio
          FROM demo.core_trainingexamattempt e JOIN demo.core_trainingassignment a ON a.id = e.assignment_id JOIN demo.core_training c ON c.id = a.training_id GROUP BY 1`,
  },
  incident_avg_resolution_days: {
    label: "incidentes de los últimos 6 meses por área",
    sql: `SELECT affected_treatment AS area, count(*) AS incidentes, count(*) FILTER (WHERE resolved_date IS NULL) AS abiertos,
            round(avg(resolved_date - detection_date), 1) AS dias_promedio
          FROM demo.core_incident WHERE NOT is_deleted AND detection_date >= current_date - 180 GROUP BY 1 ORDER BY incidentes DESC`,
  },
  arcop_avg_days: {
    label: "por mes de recepción",
    sql: `SELECT to_char(date_trunc('month', reception_datetime), 'YYYY-MM') AS mes, count(*) AS solicitudes,
            round(avg(extract(epoch FROM response_datetime - reception_datetime) / 86400)::numeric, 1) AS dias_promedio,
            count(*) FILTER (WHERE response_datetime - reception_datetime > make_interval(days => coalesce(sla_days, 20))) AS fuera_de_plazo,
            count(*) FILTER (WHERE response_datetime IS NULL) AS pendientes
          FROM demo.core_arcorequest WHERE NOT is_deleted AND reception_datetime >= now() - interval '6 months' GROUP BY 1 ORDER BY 1`,
  },
  documents_current: {
    label: "documentos vencidos (más de 12 meses sin revisión)",
    sql: `SELECT code AS codigo, name AS documento, responsible AS responsable, to_char(approved_at, 'DD/MM/YYYY') AS ultima_aprobacion
          FROM demo.core_document WHERE NOT is_deleted AND NOT (status = 'A' AND approved_at >= now() - interval '365 days') ORDER BY approved_at`,
  },
  soa_orphan_controls: {
    label: "controles aplicables sin riesgo asociado",
    sql: `SELECT c.code AS control, c.name AS nombre FROM demo.core_gapannexaassessment g JOIN demo.core_annexacontrol c ON c.id = g.annex_a_control_id
          WHERE NOT g.is_deleted AND g.is_applicable AND NOT EXISTS (SELECT 1 FROM demo.core_riskcontrol_annex_a_controls x WHERE x.annexacontrol_id = g.annex_a_control_id) ORDER BY c.sort_order`,
  },
  audit_overdue_actions: {
    label: "acciones de auditoría vencidas",
    sql: `SELECT p.action_plan AS accion, p.responsible AS responsable, to_char(p.due_date, 'DD/MM/YYYY') AS vencio, p.progress AS avance FROM demo.core_auditactionplan p
          WHERE p.status <> 'C' AND p.due_date < current_date ORDER BY p.due_date`,
  },
  compliance_global: {
    label: "grupos del Anexo A con menor cumplimiento",
    sql: `SELECT c.group_name AS grupo, count(*) AS controles, round(avg(g.compliance), 1) AS cumplimiento FROM demo.core_gapannexaassessment g
          JOIN demo.core_annexacontrol c ON c.id = g.annex_a_control_id WHERE NOT g.is_deleted AND g.is_applicable GROUP BY 1 ORDER BY 3 LIMIT 6`,
  },
  data_asset_evaluation_coverage: {
    label: "activos con datos personales sin EIPD",
    sql: `SELECT a.code AS activo, a.name AS nombre, a.owner AS propietario FROM demo.core_asset a WHERE NOT a.is_deleted AND a.is_data_asset
          AND NOT EXISTS (SELECT 1 FROM demo.core_personaldataimpactassessment p WHERE p.asset_id = a.id AND NOT p.is_deleted)`,
  },
  risk_evaluation_coverage: {
    label: "activos sin evaluación de riesgo",
    sql: `SELECT a.code AS activo, a.name AS nombre FROM demo.core_asset a WHERE NOT a.is_deleted
          AND NOT EXISTS (SELECT 1 FROM demo.core_riskevaluationasset x WHERE x.asset_id = a.id) ORDER BY a.code`,
  },
  risk_chronic: {
    label: "riesgos residuales altos con tratamiento no eficaz",
    sql: `SELECT risk_code AS riesgo, risk_owner AS responsable, residual_severity AS severidad FROM demo.core_riskevaluation WHERE NOT is_deleted AND residual_severity IN ('H','C') AND is_effective = 'N'`,
  },
  security_failed_logins_30d: {
    label: "por semana",
    sql: `SELECT to_char(date_trunc('week', created_at), 'DD/MM') AS semana, count(*) AS intentos_fallidos FROM demo.core_securitylog
          WHERE action = 'LOGIN_FAILED' AND created_at >= now() - interval '90 days' GROUP BY date_trunc('week', created_at) ORDER BY date_trunc('week', created_at)`,
  },
};
BREAKDOWN.arcop_ontime_rate = BREAKDOWN.arcop_avg_days;
BREAKDOWN.risk_treatment_coverage = {
  label: "evaluaciones sin plan de tratamiento",
  sql: `SELECT r.risk_code AS riesgo, r.risk_owner AS responsable FROM demo.core_riskevaluation r WHERE NOT r.is_deleted AND NOT EXISTS (SELECT 1 FROM demo.core_risktreatment t WHERE t.evaluation_id = r.id)`,
};
BREAKDOWN.soa_coverage = {
  label: "controles aplicables pendientes de evaluar",
  sql: `SELECT c.code AS control, c.name AS nombre FROM demo.core_gapannexaassessment g JOIN demo.core_annexacontrol c ON c.id = g.annex_a_control_id WHERE g.is_applicable AND g.status = 'P'`,
};

const CROSS: Record<string, { label: string; sql: string }> = {
  incidentes_x_capacitacion: {
    label: "incidentes de los últimos 90 días frente a la capacitación del área",
    sql: `WITH cap AS (SELECT p.area, round(100.0 * count(*) FILTER (WHERE t.passed) / count(*), 1) AS capacitacion
                     FROM demo.core_trainingassignment t JOIN demo.core_userprofile p ON p.user_id = t.user_id WHERE t.is_mandatory GROUP BY 1)
          SELECT i.affected_treatment AS area, count(*) AS incidentes, cap.capacitacion AS capacitacion_pct
          FROM demo.core_incident i LEFT JOIN cap ON cap.area = i.affected_treatment
          WHERE NOT i.is_deleted AND i.detection_date >= current_date - 90 GROUP BY 1, 3 ORDER BY 2 DESC`,
  },
  consentimientos_x_finalidad: BREAKDOWN.consent_active_rate,
  documentos_vencidos_x_responsable: {
    label: "documentos vencidos por responsable",
    sql: `SELECT responsible AS responsable, count(*) FILTER (WHERE NOT (status = 'A' AND approved_at >= now() - interval '365 days')) AS vencidos, count(*) AS total
          FROM demo.core_document WHERE NOT is_deleted GROUP BY 1 ORDER BY 2 DESC`,
  },
  arco_x_tratamiento: {
    label: "solicitudes ARCO por tratamiento",
    sql: `SELECT treatment AS tratamiento, count(*) AS solicitudes, round(avg(extract(epoch FROM response_datetime - reception_datetime) / 86400)::numeric, 1) AS dias_promedio
          FROM demo.core_arcorequest WHERE NOT is_deleted AND reception_datetime >= now() - interval '6 months' GROUP BY 1 ORDER BY 2 DESC`,
  },
};

const SIM: Record<string, string> = {
  training_completion_rate: "SELECT count(*) FILTER (WHERE passed) AS ok, count(*) AS total FROM demo.core_trainingassignment WHERE is_mandatory",
  consent_active_rate: "SELECT count(*) FILTER (WHERE status = 'A' AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())) AS ok, count(*) AS total FROM demo.core_consent WHERE NOT is_deleted",
  documents_current: "SELECT count(*) FILTER (WHERE status = 'A' AND approved_at >= now() - interval '365 days') AS ok, count(*) AS total FROM demo.core_document WHERE NOT is_deleted",
  risk_evaluation_coverage:
    "SELECT (SELECT count(DISTINCT asset_id) FROM demo.core_riskevaluationasset) AS ok, (SELECT count(*) FROM demo.core_asset WHERE NOT is_deleted) AS total",
  data_asset_evaluation_coverage:
    "SELECT count(*) FILTER (WHERE EXISTS (SELECT 1 FROM demo.core_personaldataimpactassessment p WHERE p.asset_id = a.id)) AS ok, count(*) AS total FROM demo.core_asset a WHERE NOT a.is_deleted AND a.is_data_asset",
};

async function kpisNow() {
  const d = await getKpis();
  return { ...d, evaluated: evaluateList(d.kpis) };
}

export async function runTool(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult> {
  switch (name) {
    case "gestitel_indicadores": {
      if (!hasGestitel()) return { lines: ["GESTITEL no está configurado"], data: { error: "Faltan GESTITEL_USER y GESTITEL_PASSWORD en el servidor" } };
      try {
        const d = await gestitelKpis((args.dominio as "todos") || "todos");
        const map: Record<string, string> = { rojo: "red", ambar: "amber", verde: "green" };
        const f = (args.estado as string) || "todos";
        const list = d.kpis.filter((k) => f === "todos" || k.status === map[f]);
        const n = (s: string) => d.kpis.filter((k) => k.status === s).length;
        const fmt = (v: number | null, u: string) => (v == null ? "sin dato" : u === "percent" ? `${v} %` : u === "days" ? `${v} días` : String(v));
        return {
          ms: d.ms,
          lines: [`${d.kpis.length} indicadores leídos de GESTITEL (API REST)`, `${n("red")} en rojo · ${n("amber")} en ámbar · ${n("green")} en verde`],
          data: {
            fuente: "GESTITEL unsa.27k.pe, API REST, cuenta de solo lectura del Agente de Indicadores",
            calculado: d.generado,
            semaforos: d.semaforos.map((s) => ({ dominio: s.label, estado: s.status, detalle: s.detail })),
            indicadores: list.map((k) => ({
              clave: k.key,
              nombre: k.label,
              dominio: k.domain,
              valor: fmt(k.value, k.unit),
              meta: (k.direction === "down" ? "≤ " : "≥ ") + fmt(k.target, k.unit),
              umbral_alerta: fmt(k.warning, k.unit),
              semaforo: k.status,
              explicacion: k.caption,
            })),
          },
        };
      } catch (e) {
        return { lines: ["No se pudo leer GESTITEL"], data: { error: (e as Error).message } };
      }
    }
    case "gestitel_registros": {
      if (!hasGestitel()) return { lines: ["GESTITEL no está configurado"], data: { error: "Faltan GESTITEL_USER y GESTITEL_PASSWORD en el servidor" } };
      try {
        const filtro = args.campo && args.valor ? { [String(args.campo)]: String(args.valor) } : undefined;
        const d = await gestitelRecurso(String(args.recurso), filtro);
        const max = Math.min(Math.max(Number(args.max_filas) || 15, 1), 40);
        const top = Object.entries(Object.values(d.conteos)[0] ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}: ${v}`).join(" · ");
        return {
          ms: d.ms,
          lines: [`${d.titulo}: ${d.total} registros leídos de GESTITEL`, ...(top ? [top] : []), "Sin datos personales (lista blanca de campos)"],
          data: { fuente: "GESTITEL unsa.27k.pe, API REST", recurso: d.titulo, total: d.total, conteos: d.conteos, filas: d.filas.slice(0, max), filas_omitidas: Math.max(0, d.total - max) },
        };
      } catch (e) {
        return { lines: ["No se pudo leer GESTITEL"], data: { error: (e as Error).message } };
      }
    }
    case "consultar_indicadores": {
      const t = Date.now();
      const d = await kpisNow();
      const filter = (args.estado as string) || "todos";
      const list = d.evaluated.filter((k) => filter === "todos" || STATE_ES[k.state] === filter);
      const count = (s: string) => d.evaluated.filter((k) => k.state === s).length;
      const worse = d.evaluated.filter((k) => k.state !== k.prevState && ["ok", "warn", "crit"].indexOf(k.state) > ["ok", "warn", "crit"].indexOf(k.prevState));
      return {
        ms: d.ms ?? Date.now() - t,
        lines: [`${d.evaluated.length} indicadores calculados${d.source === "pims" ? " en vivo" : " (demostración)"}`, `${count("crit")} en rojo · ${count("warn")} en alerta · ${count("ok")} en meta`, ...(worse.length ? [`${worse.length} ${worse.length === 1 ? "empeoró" : "empeoraron"} de estado respecto al mes anterior`] : [])],
        data: {
          fuente: d.source === "pims" ? "base del PIMS (Supabase), rol de solo lectura" : "catálogo de demostración",
          meses: d.months,
          indicadores: list.map((k) => ({
            clave: k.key,
            nombre: k.name,
            dominio: DOMAINS.find((x) => x.id === k.domain)?.name,
            valor: formatKpi(k.value, k.unit),
            mes_anterior: formatKpi(k.prev, k.unit),
            meta: (k.lowerIsBetter ? "≤ " : "≥ ") + formatKpi(k.target, k.unit),
            umbral_alerta: formatKpi(k.warning, k.unit),
            estado: STATE_ES[k.state],
            estado_mes_anterior: STATE_ES[k.prevState],
            requisito: k.control,
          })),
        },
      };
    }
    case "detalle_indicador": {
      const key = String(args.kpi);
      const def = KPI_SQL[key];
      if (!def) return { lines: ["Indicador desconocido"], data: { error: `No existe el indicador ${key}` } };
      const d = await kpisNow();
      const k = d.evaluated.find((x) => x.key === key)!;
      const b = BREAKDOWN[key];
      let rows: unknown[] = [];
      let ms = 0;
      if (b && hasDb()) {
        const r = await timed(b.sql);
        rows = r.rows;
        ms = r.ms;
      }
      return {
        ms,
        lines: [`${k.name}: ${formatKpi(k.value, k.unit)} (meta ${formatKpi(k.target, k.unit)})`, b ? `Desglose ${b.label}: ${rows.length} filas` : "Sin desglose adicional", "Solo conteos y códigos, sin datos personales (Anexo 05)"],
        data: { indicador: k.name, formula: def.explain, tabla: k.source, valor: formatKpi(k.value, k.unit), meta: formatKpi(k.target, k.unit), estado: STATE_ES[k.state], desglose: b ? { criterio: b.label, filas: rows } : null },
      };
    }
    case "ver_tendencia": {
      const keys = ((args.kpis as string[]) ?? []).filter((x) => KPI_SQL[x]);
      const n = Math.max(0, Math.min(6, Number(args.proyectar_meses ?? 3)));
      const back = Math.max(6, Math.min(48, Number(args.meses_atras ?? 6)));
      const d = await kpisNow();
      // Historia larga: se lee directo de las fotos mensuales del tablero (core_dashboardsnapshot)
      let long: { m: string; kpi_key: string; value: string }[] = [];
      let ms = 0;
      if (back > 6 && hasDb()) {
        const r = await timed<{ m: string; kpi_key: string; value: string }>(
          `SELECT to_char(month, 'YYYY-MM') m, kpi_key, value FROM demo.core_dashboardsnapshot
           WHERE has_data AND kpi_key = ANY($1) AND month >= date_trunc('month', now()) - make_interval(months => $2) AND month < date_trunc('month', now()) ORDER BY month`,
          [keys, back - 1],
        );
        long = r.rows;
        ms = r.ms;
      }
      const out = keys.map((key) => {
        const k = d.evaluated.find((x) => x.key === key)!;
        const rows = long.filter((r) => r.kpi_key === key);
        const meses = rows.length ? [...rows.map((r) => r.m), "actual"] : d.months;
        const h = rows.length ? [...rows.map((r) => Number(r.value)), k.value] : k.history.filter((v) => Number.isFinite(v));
        // La pendiente y la proyección usan solo los últimos 6 puntos (lo reciente), aunque se pida más historia
        const last = h.slice(-6);
        const slope = last.length > 1 ? (last[last.length - 1] - last[0]) / (last.length - 1) : 0;
        const proj = Array.from({ length: n }, (_, i) => Math.round((h[h.length - 1] + slope * (i + 1)) * 10) / 10);
        const monthsToTarget = slope && (k.lowerIsBetter ? slope < 0 : slope > 0) ? Math.ceil(Math.abs((k.target - k.value) / slope)) : null;
        const byYear: Record<string, number> = {};
        if (rows.length) {
          for (const y of [...new Set(rows.map((r) => r.m.slice(0, 4)))]) {
            const v = rows.filter((r) => r.m.startsWith(y)).map((r) => Number(r.value));
            byYear[y] = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
          }
        }
        return { clave: key, nombre: k.name, meses, serie: h, promedio_por_anio: rows.length ? byYear : undefined, cambio_promedio_mensual: Math.round(slope * 100) / 100, proyeccion: proj, meses_para_llegar_a_la_meta: k.state === "ok" ? 0 : monthsToTarget, meta: k.target };
      });
      return {
        ms,
        lines: out.map((o) => `${o.nombre}: ${o.serie[0]} (${o.meses[0]}) → ${o.serie[o.serie.length - 1]} (${o.cambio_promedio_mensual > 0 ? "+" : ""}${o.cambio_promedio_mensual}/mes)`).slice(0, 3),
        data: { tendencias: out },
      };
    }
    case "cruzar_indicadores": {
      const c = CROSS[String(args.cruce)];
      if (!c || !hasDb()) return { lines: ["Cruce no disponible sin conexión"], data: { error: "Sin conexión a la base del PIMS" } };
      const r = await timed(c.sql);
      return { ms: r.ms, lines: [`Cruce: ${c.label}`, `${r.rows.length} filas agregadas`], data: { cruce: c.label, filas: r.rows } };
    }
    case "simular_escenario": {
      const key = String(args.kpi);
      const n = Number(args.registros ?? 0);
      const sql = SIM[key];
      if (!sql || !hasDb()) return { lines: ["Simulación no disponible"], data: { error: "Indicador no simulable o sin conexión" } };
      const r = await timed<{ ok: string; total: string }>(sql);
      const ok = Number(r.rows[0].ok);
      const total = Number(r.rows[0].total);
      const d = await kpisNow();
      const k = d.evaluated.find((x) => x.key === key)!;
      const after = pct(Math.min(total, ok + n), total);
      const needed = Math.max(0, Math.ceil((k.target / 100) * total - ok));
      return {
        ms: r.ms,
        lines: [`${k.name}: ${formatKpi(pct(ok, total), "%")} → ${formatKpi(after, "%")} con ${n} registros más`, `Para llegar a la meta faltan ${needed} registros`],
        data: { indicador: k.name, actual: pct(ok, total), con_cambio: after, registros_corregidos: n, meta: k.target, registros_que_faltan_para_la_meta: needed, total_registros: total },
      };
    }
    case "consultar_medidas_correctivas": {
      const { actions } = await listActions();
      return {
        lines: [`${actions.length} medidas registradas`, `${actions.filter((a) => a.status === "propuesta").length} por aprobar · ${actions.filter((a) => a.status === "en_curso").length} en curso`],
        data: { medidas: actions.map((a) => ({ id: a.id, indicador: a.kpi, titulo: a.title, estado: a.status, responsable: a.owner, fecha_limite: a.due, efectividad: a.effectiveness ?? null })) },
      };
    }
    case "rellenar_plantilla": {
      const secs = (args.secciones as { id: string; texto: string }[]) ?? [];
      const valid = new Set((ctx.docSections ?? []).map((s) => s.id));
      if (!ctx.docId) return { lines: ["No hay un documento abierto"], data: { error: "No hay un documento abierto para rellenar" } };
      const done: string[] = [];
      for (const s of secs) {
        if (!valid.has(s.id) || !s.texto?.trim()) continue;
        // El documento no lleva markdown: se quitan las negritas y cursivas que el modelo use por costumbre
        s.texto = s.texto.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1").replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,;:]|$)/g, "$1$2");
        // Sin el título de la sección repetido al inicio (el documento ya lo trae) y con viñetas reales
        const title = (ctx.docSections ?? []).find((x) => x.id === s.id)?.title.replace(/^[\d.]+\s*/, "").toLowerCase() ?? "";
        const lines = s.texto.trim().split("\n");
        // Una primera línea corta, sin punto final, que empieza con el número de sección o con la primera palabra del título
        const first = lines[0].trim();
        const word = title.split(/\s+/)[0];
        if (lines.length > 1 && first.length < 90 && !/[.:]$/.test(first) && (/^#*\s*\d+(\.\d+)*\.?\s/.test(first) || (word && first.replace(/^#+\s*/, "").toLowerCase().startsWith(word)))) lines.shift();
        s.texto = lines
          .map((l) => l.replace(/^(\s*)[-*]\s+/, (_, sp: string) => (sp.length >= 2 ? "      ◦ " : "• ")))
          .join("\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        ctx.emit({ type: "doc_section", docId: ctx.docId, sectionId: s.id, text: s.texto.trim() });
        done.push(s.id);
        ctx.filled?.add(s.id);
        // Espera a que la interfaz termine de escribir la sección (y de llenar su tabla) antes de la siguiente
        await new Promise((r) => setTimeout(r, Math.min(9000, sectionMs(s.texto.trim(), ctx.rowsAfter?.[s.id]))));
      }
      const missing = ctx.edit ? [] : [...valid].filter((id) => !done.includes(id) && !ctx.filled?.has(id));
      return {
        lines: [`${done.length} ${done.length === 1 ? "sección redactada" : "secciones redactadas"} en el borrador`, ...(missing.length ? [`Pendientes: ${missing.join(", ")}`] : [])],
        data: { escritas: done, pendientes: missing, ids_invalidos: secs.filter((s) => !valid.has(s.id)).map((s) => s.id) },
      };
    }
    case "proponer_medida_correctiva": {
      // Si el modelo omite un campo obligatorio, no se registra nada: se le devuelve el error para que reintente
      const faltan = ["kpi", "titulo", "descripcion_no_conformidad", "causa", "medida", "responsable", "fecha_limite"].filter((k) => !String(args[k] ?? "").trim());
      if (faltan.length) return { lines: [`Faltan campos: ${faltan.join(", ")}`], data: { error: `Faltan campos obligatorios: ${faltan.join(", ")}. Vuelve a llamar con todos.` } };
      const a = await proposeAction({
        kpi: String(args.kpi),
        title: String(args.titulo),
        desc: String(args.descripcion_no_conformidad),
        where: String(args.identificada_en ?? "Indicadores del PIMS"),
        cause: String(args.causa),
        action: String(args.medida),
        owner: String(args.responsable),
        due: String(args.fecha_limite),
      });
      if (!a) return { lines: ["No se pudo registrar la propuesta"], data: { error: "Sin conexión a la base para registrar la propuesta" } };
      if (a.status === "propuesta") ctx.emit({ type: "approval", id: a.id, title: `Registrar la medida correctiva ${a.id}`, detail: `${a.title} · se avisará al Agente de Acciones Correctivas (G6)`, action: a });
      return {
        lines: [a.status === "propuesta" ? `${a.id}: ${a.title}` : `Ya existe ${a.id} (${a.status === "en_curso" ? "en curso" : a.status})`, "Espera tu aprobación antes de escribir en el PIMS"],
        data: { id: a.id, estado: a.status, nota: a.status === "propuesta" ? "Propuesta creada; pendiente de aprobación humana" : "Ya existía una medida abierta para este indicador" },
      };
    }
  }
  return { lines: ["Herramienta desconocida"], data: { error: `Herramienta desconocida: ${name}` } };
}

/** Resumen corto de los argumentos para mostrar en el panel */
export function argSummary(name: string, args: Record<string, unknown>): string {
  if (name === "rellenar_plantilla") return `${((args.secciones as unknown[]) ?? []).length} secciones`;
  if (name === "proponer_medida_correctiva") return `"${args.kpi}"`;
  return Object.entries(args)
    .map(([k, v]) => `${k}=${Array.isArray(v) ? `[${v.join(", ")}]` : JSON.stringify(v)}`)
    .join(" ")
    .slice(0, 80);
}
