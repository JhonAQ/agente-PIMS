// Los 20 indicadores del Dashboard Ejecutivo calculados en vivo sobre la base del PIMS (esquema demo).
// Cada consulta devuelve solo agregados: ningún dato personal sale de la base (Anexo 05).

export const KPI_SQL: Record<string, { sql: string; decimals: number; explain: string }> = {
  risk_evaluation_coverage: {
    decimals: 0,
    explain: "Activos con al menos una evaluación de riesgo vigente / activos registrados",
    sql: `SELECT 100.0 * count(DISTINCT rea.asset_id) / NULLIF((SELECT count(*) FROM demo.core_asset WHERE NOT is_deleted), 0)
          FROM demo.core_riskevaluationasset rea JOIN demo.core_riskevaluation r ON r.id = rea.evaluation_id AND NOT r.is_deleted
          JOIN demo.core_asset a ON a.id = rea.asset_id AND NOT a.is_deleted`,
  },
  risk_treatment_coverage: {
    decimals: 0,
    explain: "Evaluaciones de riesgo con plan de tratamiento / evaluaciones de riesgo",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE EXISTS (SELECT 1 FROM demo.core_risktreatment t WHERE t.evaluation_id = r.id)) / NULLIF(count(*), 0)
          FROM demo.core_riskevaluation r WHERE NOT r.is_deleted`,
  },
  risk_avg_reduction: {
    decimals: 0,
    explain: "Promedio de la reducción del riesgo (controlado → residual)",
    sql: `SELECT avg(reduction) FROM demo.core_riskevaluation WHERE NOT is_deleted AND reduction IS NOT NULL`,
  },
  risk_chronic: {
    decimals: 0,
    explain: "Riesgos con severidad residual alta o crítica cuyo tratamiento no fue eficaz",
    sql: `SELECT count(*) FROM demo.core_riskevaluation WHERE NOT is_deleted AND residual_severity IN ('H','C') AND is_effective = 'N'`,
  },
  risk_needs_review: {
    decimals: 0,
    explain: "Riesgos sin verificación en los últimos 12 meses",
    sql: `SELECT count(*) FROM demo.core_riskevaluation WHERE NOT is_deleted AND (verification_date IS NULL OR verification_date < current_date - 365)`,
  },
  compliance_global: {
    decimals: 1,
    explain: "Promedio del cumplimiento de requisitos (cláusulas) y de controles aplicables del Anexo A",
    sql: `SELECT ((SELECT avg(compliance) FROM demo.core_gaprequirement WHERE NOT is_deleted)
              + (SELECT avg(compliance) FROM demo.core_gapannexaassessment WHERE NOT is_deleted AND is_applicable)) / 2`,
  },
  soa_coverage: {
    decimals: 0,
    explain: "Controles aplicables de la declaración de aplicabilidad ya evaluados / controles aplicables",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE status <> 'P') / NULLIF(count(*), 0) FROM demo.core_gapannexaassessment WHERE NOT is_deleted AND is_applicable`,
  },
  soa_orphan_controls: {
    decimals: 0,
    explain: "Controles aplicables que ningún riesgo justifica",
    sql: `SELECT count(*) FROM demo.core_gapannexaassessment g WHERE NOT g.is_deleted AND g.is_applicable
          AND NOT EXISTS (SELECT 1 FROM demo.core_riskcontrol_annex_a_controls x WHERE x.annexacontrol_id = g.annex_a_control_id)`,
  },
  audit_overdue_actions: {
    decimals: 0,
    explain: "Acciones de planes de auditoría vencidas y no cerradas",
    sql: `SELECT count(*) FROM demo.core_auditactionplan WHERE status <> 'C' AND due_date < current_date`,
  },
  documents_current: {
    decimals: 0,
    explain: "Documentos aprobados y revisados en los últimos 12 meses / documentos del PIMS",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE status = 'A' AND approved_at >= now() - interval '365 days') / NULLIF(count(*), 0) FROM demo.core_document WHERE NOT is_deleted`,
  },
  arcop_ontime_rate: {
    decimals: 0,
    explain: "Solicitudes ARCO respondidas dentro del plazo legal (últimos 6 meses)",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE response_datetime - reception_datetime <= make_interval(days => coalesce(sla_days, 20))) / NULLIF(count(*), 0)
          FROM demo.core_arcorequest WHERE NOT is_deleted AND response_datetime IS NOT NULL AND reception_datetime >= now() - interval '6 months'`,
  },
  arcop_avg_days: {
    decimals: 1,
    explain: "Días promedio entre la recepción y la respuesta de solicitudes ARCO (últimos 6 meses)",
    sql: `SELECT avg(extract(epoch FROM response_datetime - reception_datetime) / 86400)
          FROM demo.core_arcorequest WHERE NOT is_deleted AND response_datetime IS NOT NULL AND reception_datetime >= now() - interval '6 months'`,
  },
  incident_avg_resolution_days: {
    decimals: 1,
    explain: "Días promedio entre la detección y la resolución de incidentes",
    sql: `SELECT avg(resolved_date - coalesce(detection_date, incident_date)) FROM demo.core_incident WHERE NOT is_deleted AND resolved_date IS NOT NULL`,
  },
  consent_active_rate: {
    decimals: 1,
    explain: "Consentimientos vigentes (activos, no revocados ni vencidos) / consentimientos registrados",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE status = 'A' AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now())) / NULLIF(count(*), 0)
          FROM demo.core_consent WHERE NOT is_deleted`,
  },
  data_asset_evaluation_coverage: {
    decimals: 0,
    explain: "Activos con datos personales que tienen evaluación de impacto (EIPD) / activos con datos personales",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE EXISTS (SELECT 1 FROM demo.core_personaldataimpactassessment p WHERE p.asset_id = a.id AND NOT p.is_deleted)) / NULLIF(count(*), 0)
          FROM demo.core_asset a WHERE NOT a.is_deleted AND a.is_data_asset`,
  },
  training_completion_rate: {
    decimals: 0,
    explain: "Asignaciones de capacitación obligatoria aprobadas / asignaciones obligatorias",
    sql: `SELECT 100.0 * count(*) FILTER (WHERE passed) / NULLIF(count(*), 0) FROM demo.core_trainingassignment WHERE is_mandatory`,
  },
  training_avg_score: {
    decimals: 0,
    explain: "Nota promedio de los exámenes de capacitación rendidos",
    sql: `SELECT avg(score) FROM demo.core_trainingexamattempt`,
  },
  staff_without_training: {
    decimals: 0,
    explain: "Personal activo sin ninguna capacitación aprobada",
    sql: `SELECT count(*) FROM demo.auth_user u WHERE u.is_active AND NOT u.is_superuser
          AND NOT EXISTS (SELECT 1 FROM demo.core_trainingassignment t WHERE t.user_id = u.id AND t.passed)`,
  },
  security_failed_logins_30d: {
    decimals: 0,
    explain: "Intentos de acceso fallidos al PIMS en los últimos 30 días",
    sql: `SELECT count(*) FROM demo.core_securitylog WHERE action = 'LOGIN_FAILED' AND created_at >= now() - interval '30 days'`,
  },
  security_active_users_30d: {
    decimals: 0,
    explain: "Usuarios que ingresaron en los últimos 30 días / usuarios activos",
    sql: `SELECT 100.0 * count(DISTINCT l.user_id) / NULLIF((SELECT count(*) FROM demo.auth_user WHERE is_active AND NOT is_superuser), 0)
          FROM demo.core_securitylog l JOIN demo.auth_user u ON u.id = l.user_id AND u.is_active AND NOT u.is_superuser
          WHERE l.action = 'LOGIN' AND l.created_at >= now() - interval '30 days'`,
  },
};

/** Una sola consulta con los 20 indicadores como columnas */
export function allKpisQuery(): string {
  return "SELECT " + Object.entries(KPI_SQL).map(([k, v]) => `round((${v.sql})::numeric, ${v.decimals}) AS ${k}`).join(",\n") + ";";
}
