// Catálogo de los 20 indicadores del Dashboard Ejecutivo del PIMS (Gestitel).
// Las claves y metas salen de demo.core_dashboardtarget (dump del profesor).
// Los valores históricos de este archivo son SINTÉTICOS (organización simulada UNSA)
// y se reemplazan por consultas reales cuando hay DATABASE_URL.

export type KpiUnit = "%" | "n" | "d";
export type KpiState = "ok" | "warn" | "crit";

export interface KpiDef {
  key: string;
  name: string;
  unit: KpiUnit;
  /** true cuando un valor menor es mejor (días, conteos de problemas) */
  lowerIsBetter: boolean;
  target: number;
  warning: number;
  domain: DomainId;
  /** Tabla principal del PIMS de donde se calcula */
  source: string;
  /** Requisito o control que respalda la medición */
  control: string;
}

export type DomainId = "riesgos" | "cumplimiento" | "derechos" | "datos" | "seguridad";

export const DOMAINS: { id: DomainId; name: string; owner: string }[] = [
  { id: "riesgos", name: "Riesgos", owner: "Alimentado por el Agente de Riesgos (G1)" },
  { id: "cumplimiento", name: "Cumplimiento y auditoría", owner: "SoA, brechas y Agente de Auditoría (G3)" },
  { id: "derechos", name: "Documentos, derechos e incidentes", owner: "Gestión de Documentos (G2), ARCO e incidentes" },
  { id: "datos", name: "Datos personales y capacitación", owner: "Consentimiento (G7), Datos y procesos (G5), capacitación" },
  { id: "seguridad", name: "Seguridad de acceso", owner: "Bitácora del PIMS" },
];

export const MONTHS = ["Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export const KPIS: (KpiDef & { history: number[] })[] = [
  { key: "risk_evaluation_coverage", name: "Cobertura de evaluación de riesgos", unit: "%", lowerIsBetter: false, target: 100, warning: 90, domain: "riesgos", source: "core_riskevaluationasset", control: "ISO/IEC 27701 cl. 6.1.2", history: [91, 90, 89, 88, 86, 84] },
  { key: "risk_treatment_coverage", name: "Cobertura de tratamiento de riesgos", unit: "%", lowerIsBetter: false, target: 100, warning: 80, domain: "riesgos", source: "core_risktreatment", control: "ISO/IEC 27701 cl. 6.1.3", history: [78, 80, 82, 83, 85, 86] },
  { key: "risk_avg_reduction", name: "Reducción promedio del riesgo", unit: "%", lowerIsBetter: false, target: 40, warning: 25, domain: "riesgos", source: "core_riskevaluation", control: "ISO/IEC 27701 cl. 8.3", history: [30, 32, 33, 35, 36, 37] },
  { key: "risk_chronic", name: "Riesgos crónicos", unit: "n", lowerIsBetter: true, target: 0, warning: 2, domain: "riesgos", source: "core_riskevaluation", control: "ISO/IEC 27701 cl. 8.3", history: [3, 3, 2, 2, 1, 1] },
  { key: "risk_needs_review", name: "Riesgos por revisar", unit: "n", lowerIsBetter: true, target: 0, warning: 0, domain: "riesgos", source: "core_riskevaluation", control: "ISO/IEC 27701 cl. 8.2", history: [2, 1, 1, 0, 0, 0] },

  { key: "compliance_global", name: "Cumplimiento global", unit: "%", lowerIsBetter: false, target: 80, warning: 60, domain: "cumplimiento", source: "core_gaprequirement + core_gapannexaassessment", control: "ISO/IEC 27701 cl. 9.1", history: [66.1, 65.8, 65.0, 64.9, 64.2, 63.4] },
  { key: "soa_coverage", name: "Cobertura de la declaración de aplicabilidad", unit: "%", lowerIsBetter: false, target: 100, warning: 80, domain: "cumplimiento", source: "core_gapannexaassessment", control: "ISO/IEC 27701 cl. 6.1.3 d)", history: [85, 87, 88, 90, 91, 92] },
  { key: "soa_orphan_controls", name: "Controles sin riesgo asociado", unit: "n", lowerIsBetter: true, target: 0, warning: 5, domain: "cumplimiento", source: "core_riskcontrol_annex_a_controls", control: "ISO/IEC 27701 cl. 6.1.3", history: [4, 4, 5, 6, 6, 7] },
  { key: "audit_overdue_actions", name: "Acciones de auditoría vencidas", unit: "n", lowerIsBetter: true, target: 0, warning: 3, domain: "cumplimiento", source: "core_auditactionplan", control: "ISO/IEC 27701 cl. 10.2", history: [1, 2, 2, 3, 2, 2] },

  { key: "documents_current", name: "Documentos vigentes", unit: "%", lowerIsBetter: false, target: 95, warning: 80, domain: "derechos", source: "core_document", control: "ISO/IEC 27701 cl. 7.5.3", history: [88, 86, 85, 83, 81, 78] },
  { key: "arcop_ontime_rate", name: "Solicitudes ARCO a tiempo", unit: "%", lowerIsBetter: false, target: 100, warning: 95, domain: "derechos", source: "core_arcorequest", control: "Ley 29733 art. 18–22", history: [100, 100, 99, 98, 98, 96] },
  { key: "arcop_avg_days", name: "Días promedio de respuesta ARCO", unit: "d", lowerIsBetter: true, target: 10, warning: 15, domain: "derechos", source: "core_arcorequest", control: "Ley 29733 art. 18–22", history: [8.4, 8.9, 9.6, 10.1, 10.7, 11.2] },
  { key: "incident_avg_resolution_days", name: "Días promedio de resolución de incidentes", unit: "d", lowerIsBetter: true, target: 5, warning: 10, domain: "derechos", source: "core_incident", control: "ISO/IEC 27701 A.3 (gestión de incidentes)", history: [7.9, 7.4, 7.1, 6.8, 6.6, 6.5] },

  { key: "consent_active_rate", name: "Consentimientos vigentes", unit: "%", lowerIsBetter: false, target: 90, warning: 75, domain: "datos", source: "core_consent", control: "ISO/IEC 27701 A.1.2.4 · Ley 29733 art. 13", history: [88.0, 85.1, 81.9, 78.4, 74.6, 71.8] },
  { key: "data_asset_evaluation_coverage", name: "Activos de datos con EIPD", unit: "%", lowerIsBetter: false, target: 100, warning: 90, domain: "datos", source: "core_personaldataimpactassessment", control: "ISO/IEC 27701 A.1.2.6", history: [80, 84, 87, 90, 92, 93] },
  { key: "training_completion_rate", name: "Capacitación completada", unit: "%", lowerIsBetter: false, target: 90, warning: 70, domain: "datos", source: "core_trainingassignment", control: "ISO/IEC 27701 cl. 7.2–7.3", history: [78, 76, 74, 71, 69, 64] },
  { key: "training_avg_score", name: "Nota promedio de capacitación", unit: "%", lowerIsBetter: false, target: 80, warning: 70, domain: "datos", source: "core_trainingexamattempt", control: "ISO/IEC 27701 cl. 7.2", history: [79, 80, 81, 82, 82, 82] },
  { key: "staff_without_training", name: "Personal sin capacitación", unit: "n", lowerIsBetter: true, target: 0, warning: 3, domain: "datos", source: "core_trainingassignment", control: "ISO/IEC 27701 cl. 7.2", history: [4, 5, 5, 6, 7, 9] },

  { key: "security_failed_logins_30d", name: "Accesos fallidos (30 días)", unit: "n", lowerIsBetter: true, target: 0, warning: 5, domain: "seguridad", source: "core_securitylog", control: "ISO/IEC 27001 A.8.5", history: [6, 4, 5, 3, 4, 3] },
  { key: "security_active_users_30d", name: "Usuarios activos (30 días)", unit: "%", lowerIsBetter: false, target: 80, warning: 50, domain: "seguridad", source: "core_securitylog", control: "ISO/IEC 27001 A.5.18", history: [72, 75, 79, 81, 84, 86] },
];

export function kpiState(def: KpiDef, value: number): KpiState {
  if (def.lowerIsBetter) return value <= def.target ? "ok" : value <= def.warning ? "warn" : "crit";
  return value >= def.target ? "ok" : value >= def.warning ? "warn" : "crit";
}

/** Decimal con coma, como en los documentos del curso (71,8) */
export function formatNum(value: number): string {
  return (Math.round(value * 10) / 10).toString().replace(".", ",");
}

export function formatKpi(value: number, unit: KpiUnit): string {
  const s = formatNum(value);
  if (unit === "%") return `${s} %`;
  if (unit === "d") return `${s} d`;
  return s;
}

export type KpiWithHistory = KpiDef & { history: number[] };

/** Evalúa una lista de indicadores (del catálogo o de la base del PIMS) */
export function evaluateList(list: KpiWithHistory[]) {
  return list.map((k) => {
    const value = k.history[k.history.length - 1];
    const prev = k.history[k.history.length - 2];
    return { ...k, value, prev, state: kpiState(k, value), prevState: kpiState(k, prev) };
  });
}

export function evaluateAll() {
  return KPIS.map((k) => {
    const value = k.history[k.history.length - 1];
    const prev = k.history[k.history.length - 2];
    return { ...k, value, prev, state: kpiState(k, value), prevState: kpiState(k, prev) };
  });
}

export type EvaluatedKpi = ReturnType<typeof evaluateAll>[number];
