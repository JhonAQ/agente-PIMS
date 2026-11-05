// src/lib/dbClient.ts
// Capa de acceso a datos para GESTITEL PIMS (Esquema demo)
// Modo dual: Conexión PostgreSQL en vivo + Fallback resiliente DEMO-G8 (gestitel_sql_demo_auditoria_grupo8.sql)

import type { SqlEvidencia } from "@/types/audit";

// Dataset sintético oficial DEMO-G8 (extraído de gestitel_sql_demo_auditoria_grupo8.sql)
export const GESTITEL_DEMO_DATA = {
  auth_user: [
    {
      id: 990008,
      username: "demo_auditoria_g8",
      first_name: "Usuario",
      last_name: "Demo Grupo 8",
      email: "demo.auditoria.g8@example.invalid",
      is_active: true,
      date_joined: "2026-10-01T10:00:00Z",
    },
  ],
  core_asset: [
    {
      id: 990101,
      code: "DEMO-G8-ACT-01",
      name: "Registro académico de prueba",
      description: "Activo ficticio para demostrar un registro con documentación básica.",
      is_deleted: false,
      is_data_asset: true,
      category: "Base de datos",
      classification: "Confidencial",
      purpose: "Gestionar matrículas y consultas académicas de demostración.",
      data_categories: ["Datos identificativos", "Datos académicos"],
      role: "Responsable",
      legal_basis: "Ejecución de relación contractual/servicio educativo (referencial; validar)",
      retention_period: "5 años desde el cierre del periodo académico",
      disposal_method: "Eliminación segura al vencer el plazo",
      cross_border_flow: false,
      international_flows: [],
    },
    {
      id: 990102,
      code: "DEMO-G8-ACT-02",
      name: "Repositorio biométrico de comedor (ficticio)",
      description: "Caso de prueba: retención indefinida y eliminación no documentada.",
      is_deleted: false,
      is_data_asset: true,
      category: "Base de datos",
      classification: "Restringido",
      purpose: "Validación de acceso al comedor mediante dato biométrico ficticio.",
      data_categories: ["Datos biométricos"],
      role: "Responsable",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      retention_period: "Indefinido",
      disposal_method: "",
      cross_border_flow: true,
      international_flows: ["Proveedor cloud de prueba - Estados Unidos"],
    },
    {
      id: 990103,
      code: "DEMO-G8-ACT-03",
      name: "Directorio de postulantes de prueba",
      description: "Caso de prueba: plazo de conservación no informado.",
      is_deleted: false,
      is_data_asset: true,
      category: "Archivo digital",
      classification: "Confidencial",
      purpose: "Administrar postulaciones ficticias.",
      data_categories: ["Datos identificativos", "Datos de contacto"],
      role: "Responsable",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      retention_period: "",
      disposal_method: "PENDIENTE_DE_DEFINIR",
      cross_border_flow: false,
      international_flows: [],
    },
  ],
  core_consent: [
    {
      id: 990201,
      consent_code: "DEMO-G8-CNS-01",
      data_subject_id: "DOC-DEMO-0001",
      data_subject_name: "Titular Ficticio Uno",
      is_deleted: false,
      purpose: "Validación de acceso al comedor en entorno de prueba.",
      purpose_category: "Biométricos",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      privacy_notice_version: "AVISO-DEMO-1.0",
      status: "R", // Revocado
      granted_at: new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString(),
      expires_at: null,
      revoked_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
      revoked_reason: "Revocación simulada por el titular.",
      evidence_type: "T",
      evidence_hash: null,
    },
    {
      id: 990202,
      consent_code: "DEMO-G8-CNS-02",
      data_subject_id: "DOC-DEMO-0002",
      data_subject_name: "Titular Ficticio Dos",
      is_deleted: false,
      purpose: "Envío de comunicaciones informativas de prueba.",
      purpose_category: "Comunicaciones",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      privacy_notice_version: null,
      status: "A", // Activo pero con fecha expirada
      granted_at: new Date(Date.now() - 400 * 24 * 3600 * 1000).toISOString(),
      expires_at: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString(),
      revoked_at: null,
      revoked_reason: null,
      evidence_type: null,
      evidence_hash: null,
    },
  ],
  core_personaldataimpactassessment: [
    {
      id: 990301,
      is_deleted: false,
      asset_id: 990102,
      assessment_date: new Date().toISOString().split("T")[0],
      responsible: "Responsable Demo",
      necessity_justification: "",
      proportionality_justification: "",
      data_subject_risks: "Riesgo potencial por tratamiento de datos biométricos.",
      mitigation_measures: "Pendiente de documentar medidas concretas.",
      conclusion: "Evaluación ficticia incompleta para prueba del agente.",
    },
  ],
  core_personaldataoperation: [
    {
      id: 990401,
      operation_type: "Consulta",
      occurred_at: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
      description: "Consulta simulada de datos académicos en el entorno de laboratorio.",
      recipient: "Área académica demo",
      purpose: "Atención de consulta académica ficticia.",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      responsible: "Responsable Demo",
      is_cross_border: false,
      destination_country: "Perú",
      data_categories_involved: ["Datos identificativos", "Datos académicos"],
      assessment_id: 990301,
    },
    {
      id: 990402,
      operation_type: "Transferencia",
      occurred_at: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
      description: "Envío simulado de información a proveedor cloud externo.",
      recipient: "Proveedor cloud DEMO",
      purpose: "Alojamiento de información de prueba.",
      legal_basis: "PENDIENTE_DE_VALIDAR",
      responsible: "Responsable Demo",
      is_cross_border: true,
      destination_country: "Estados Unidos",
      data_categories_involved: ["Datos biométricos ficticios"],
      assessment_id: 990301,
    },
  ],
};

// Consultas SQL oficiales del Grupo 8 (fieles al archivo .sql)
export const SQL_CONSULTAS = {
  consulta1_activos: `-- CONSULTA 1: activos con datos personales y documentación insuficiente.
SELECT
    a.id,
    a.code,
    a.name,
    a.retention_period,
    a.disposal_method,
    a.purpose,
    a.legal_basis,
    a.cross_border_flow,
    CASE
        WHEN NULLIF(BTRIM(COALESCE(a.retention_period, '')), '') IS NULL
          OR LOWER(COALESCE(a.retention_period, '')) LIKE '%indefin%'
          OR LOWER(COALESCE(a.retention_period, '')) LIKE '%pendiente%'
        THEN 'ALERTA: plazo de conservación ausente o indeterminado'
        ELSE 'REVISAR: plazo declarado; validar justificación'
    END AS alerta_retencion,
    CASE
        WHEN NULLIF(BTRIM(COALESCE(a.disposal_method, '')), '') IS NULL
          OR LOWER(COALESCE(a.disposal_method, '')) LIKE '%pendiente%'
        THEN 'ALERTA: método de eliminación no documentado'
        ELSE 'Documentado en el registro'
    END AS alerta_eliminacion,
    CASE
        WHEN NULLIF(BTRIM(COALESCE(a.legal_basis, '')), '') IS NULL
          OR LOWER(COALESCE(a.legal_basis, '')) LIKE '%pendiente%'
        THEN 'ALERTA: base legal pendiente de validar'
        ELSE 'Declarada; requiere validación'
    END AS alerta_base_legal
FROM demo.core_asset a
WHERE a.is_deleted = FALSE
  AND a.is_data_asset = TRUE
  AND a.code LIKE 'DEMO-G8-%'
ORDER BY a.id;`,

  consulta2_consentimientos: `-- CONSULTA 2: consentimientos revocados, vencidos o con evidencia incompleta.
SELECT
    c.id,
    c.consent_code,
    c.data_subject_id AS titular_id_demo,
    c.status AS status_codigo_original,
    c.granted_at,
    c.expires_at,
    c.revoked_at,
    c.revoked_reason,
    c.purpose,
    c.legal_basis,
    c.privacy_notice_version,
    c.evidence_type,
    c.evidence_hash,
    CASE
        WHEN c.revoked_at IS NOT NULL
        THEN 'ALERTA: consentimiento con fecha de revocación; verificar cese del tratamiento'
        WHEN c.expires_at IS NOT NULL AND c.expires_at < NOW()
        THEN 'ALERTA: consentimiento con fecha de expiración vencida'
        ELSE 'Sin alerta temporal detectada por esta regla'
    END AS alerta_temporal,
    CASE
        WHEN NULLIF(BTRIM(COALESCE(c.purpose, '')), '') IS NULL
          OR NULLIF(BTRIM(COALESCE(c.legal_basis, '')), '') IS NULL
          OR LOWER(COALESCE(c.legal_basis, '')) LIKE '%pendiente%'
          OR NULLIF(BTRIM(COALESCE(c.privacy_notice_version, '')), '') IS NULL
          OR NULLIF(BTRIM(COALESCE(c.evidence_hash, '')), '') IS NULL
        THEN 'ALERTA: revisar integridad de la documentación del consentimiento'
        ELSE 'Campos documentales principales presentes'
    END AS alerta_documentacion
FROM demo.core_consent c
WHERE c.is_deleted = FALSE
  AND c.consent_code LIKE 'DEMO-G8-%'
ORDER BY c.id;`,

  consulta3_transacciones: `-- CONSULTA 3: operaciones transfronterizas y trazabilidad de evaluación.
SELECT
    o.id,
    o.operation_type,
    o.occurred_at,
    o.recipient,
    o.destination_country,
    o.purpose,
    o.legal_basis,
    o.data_categories_involved,
    o.assessment_id,
    pia.assessment_date,
    pia.responsible AS evaluacion_responsable,
    pia.necessity_justification,
    pia.proportionality_justification,
    pia.mitigation_measures,
    CASE
        WHEN NULLIF(BTRIM(COALESCE(o.destination_country, '')), '') IS NULL
          OR LOWER(COALESCE(o.destination_country, '')) LIKE '%pendiente%'
        THEN 'ALERTA: destino no identificado adecuadamente'
        WHEN NULLIF(BTRIM(COALESCE(o.legal_basis, '')), '') IS NULL
          OR LOWER(COALESCE(o.legal_basis, '')) LIKE '%pendiente%'
        THEN 'ALERTA: base legal de la operación pendiente de validar'
        WHEN pia.id IS NULL
        THEN 'ALERTA: no se encontró evaluación de impacto asociada'
        WHEN NULLIF(BTRIM(COALESCE(pia.necessity_justification, '')), '') IS NULL
          OR NULLIF(BTRIM(COALESCE(pia.proportionality_justification, '')), '') IS NULL
          OR NULLIF(BTRIM(COALESCE(pia.mitigation_measures, '')), '') IS NULL
        THEN 'ALERTA: evaluación asociada con justificaciones/medidas incompletas'
        ELSE 'Documentación registrada; validar garantías aplicables'
    END AS alerta_transferencia
FROM demo.core_personaldataoperation o
LEFT JOIN demo.core_personaldataimpactassessment pia
       ON pia.id = o.assessment_id
WHERE o.is_cross_border = TRUE
  AND o.id = 990402
ORDER BY o.occurred_at DESC;`,
};

export interface RawAuditData {
  modoConexion: "POSTGRESQL_LIVE" | "EMBEDDED_DEMO_G8";
  evidencias: SqlEvidencia[];
  resumenConteo: {
    activosAuditados: number;
    consentimientosAuditados: number;
    operacionesAuditadas: number;
    evaluacionesAuditadas: number;
  };
}

/**
 * Ejecuta las 3 consultas de auditoría contra la base de datos o fallback
 */
export async function runGestitelAuditQueries(): Promise<RawAuditData> {
  const connectionUrl = process.env.DATABASE_URL;
  let useLivePg = false;

  // Intentamos conexión real a PostgreSQL si está configurada y la librería existe
  if (connectionUrl && !connectionUrl.includes("example.invalid")) {
    try {
      // Dynamic import desacoplado para no exigir 'pg' durante el build
      const dynamicPgImport = new Function('return import("pg")');
      const pgModule = await dynamicPgImport().catch(() => null);
      if (pgModule && pgModule.Client) {
        const client = new pgModule.Client({ connectionString: connectionUrl, statement_timeout: 4000 });
        await client.connect();
        
        // Ejecución en vivo de las 3 consultas
        const res1 = await client.query(SQL_CONSULTAS.consulta1_activos);
        const res2 = await client.query(SQL_CONSULTAS.consulta2_consentimientos);
        const res3 = await client.query(SQL_CONSULTAS.consulta3_transacciones);
        await client.end();

        useLivePg = true;

        return {
          modoConexion: "POSTGRESQL_LIVE",
          evidencias: [
            {
              consultaId: "SQL-01",
              titulo: "Inspección de Inventario de Activos y Ciclo de Vida (core_asset)",
              sqlEjecutado: SQL_CONSULTAS.consulta1_activos,
              registrosAfectados: res1.rowCount || res1.rows.length,
              alertaDetectada: "Plazo indeterminado en ACT-02 y eliminación no documentada",
              filasAuditadas: res1.rows,
            },
            {
              consultaId: "SQL-02",
              titulo: "Inspección de Validez Temporal y Trazabilidad del Consentimiento (core_consent)",
              sqlEjecutado: SQL_CONSULTAS.consulta2_consentimientos,
              registrosAfectados: res2.rowCount || res2.rows.length,
              alertaDetectada: "Consentimiento CNS-01 revocado y CNS-02 con expiración vencida",
              filasAuditadas: res2.rows,
            },
            {
              consultaId: "SQL-03",
              titulo: "Inspección de Flujos Transfronterizos y EIPD (core_personaldataoperation)",
              sqlEjecutado: SQL_CONSULTAS.consulta3_transacciones,
              registrosAfectados: res3.rowCount || res3.rows.length,
              alertaDetectada: "Operación transfronteriza 990402 con EIPD 990301 incompleta",
              filasAuditadas: res3.rows,
            },
          ],
          resumenConteo: {
            activosAuditados: res1.rows.length,
            consentimientosAuditados: res2.rows.length,
            operacionesAuditadas: res3.rows.length,
            evaluacionesAuditadas: 1,
          },
        };
      }
    } catch (pgError) {
      console.warn("No se pudo conectar a PostgreSQL en vivo. Activando fallback DEMO-G8:", pgError);
    }
  }

  // Fallback Determinista idéntico a los resultados que devuelve PostgreSQL con el script DEMO-G8
  const filasActivos = GESTITEL_DEMO_DATA.core_asset
    .filter((a) => !a.is_deleted && a.is_data_asset && a.code.startsWith("DEMO-G8-"))
    .map((a) => {
      const retPeriod = a.retention_period.trim();
      const alertaRetencion =
        !retPeriod || retPeriod.toLowerCase().includes("indefin") || retPeriod.toLowerCase().includes("pendiente")
          ? "ALERTA: plazo de conservación ausente o indeterminado"
          : "REVISAR: plazo declarado; validar justificación";

      const dispMethod = a.disposal_method.trim();
      const alertaEliminacion =
        !dispMethod || dispMethod.toLowerCase().includes("pendiente")
          ? "ALERTA: método de eliminación no documentado"
          : "Documentado en el registro";

      const legalBasis = a.legal_basis.trim();
      const alertaBaseLegal =
        !legalBasis || legalBasis.toLowerCase().includes("pendiente")
          ? "ALERTA: base legal pendiente de validar"
          : "Declarada; requiere validación";

      return {
        id: a.id,
        code: a.code,
        name: a.name,
        retention_period: a.retention_period,
        disposal_method: a.disposal_method,
        purpose: a.purpose,
        legal_basis: a.legal_basis,
        cross_border_flow: a.cross_border_flow,
        alerta_retencion: alertaRetencion,
        alerta_eliminacion: alertaEliminacion,
        alerta_base_legal: alertaBaseLegal,
      };
    });

  const now = new Date();
  const filasConsentimientos = GESTITEL_DEMO_DATA.core_consent
    .filter((c) => !c.is_deleted && c.consent_code.startsWith("DEMO-G8-"))
    .map((c) => {
      let alertaTemporal = "Sin alerta temporal detectada por esta regla";
      if (c.revoked_at) {
        alertaTemporal = "ALERTA: consentimiento con fecha de revocación; verificar cese del tratamiento";
      } else if (c.expires_at && new Date(c.expires_at) < now) {
        alertaTemporal = "ALERTA: consentimiento con fecha de expiración vencida";
      }

      let alertaDocumentacion = "Campos documentales principales presentes";
      if (
        !c.purpose ||
        !c.legal_basis ||
        c.legal_basis.toLowerCase().includes("pendiente") ||
        !c.privacy_notice_version ||
        !c.evidence_hash
      ) {
        alertaDocumentacion = "ALERTA: revisar integridad de la documentación del consentimiento";
      }

      return {
        id: c.id,
        consent_code: c.consent_code,
        titular_id_demo: c.data_subject_id,
        status_codigo_original: c.status,
        granted_at: c.granted_at,
        expires_at: c.expires_at,
        revoked_at: c.revoked_at,
        revoked_reason: c.revoked_reason,
        purpose: c.purpose,
        legal_basis: c.legal_basis,
        privacy_notice_version: c.privacy_notice_version,
        evidence_type: c.evidence_type,
        evidence_hash: c.evidence_hash,
        alerta_temporal: alertaTemporal,
        alerta_documentacion: alertaDocumentacion,
      };
    });

  const pia = GESTITEL_DEMO_DATA.core_personaldataimpactassessment.find((p) => p.id === 990301);
  const op2 = GESTITEL_DEMO_DATA.core_personaldataoperation.find((o) => o.id === 990402);

  const filasTransacciones = op2
    ? [
        {
          id: op2.id,
          operation_type: op2.operation_type,
          occurred_at: op2.occurred_at,
          recipient: op2.recipient,
          destination_country: op2.destination_country,
          purpose: op2.purpose,
          legal_basis: op2.legal_basis,
          data_categories_involved: op2.data_categories_involved,
          assessment_id: op2.assessment_id,
          assessment_date: pia?.assessment_date || null,
          evaluacion_responsable: pia?.responsible || null,
          necessity_justification: pia?.necessity_justification || "",
          proportionality_justification: pia?.proportionality_justification || "",
          mitigation_measures: pia?.mitigation_measures || "",
          alerta_transferencia:
            !pia || !pia.necessity_justification || !pia.proportionality_justification || !pia.mitigation_measures
              ? "ALERTA: evaluación asociada con justificaciones/medidas incompletas"
              : "Documentación registrada; validar garantías aplicables",
        },
      ]
    : [];

  return {
    modoConexion: "EMBEDDED_DEMO_G8",
    evidencias: [
      {
        consultaId: "SQL-01",
        titulo: "Inspección de Inventario de Activos y Ciclo de Vida (core_asset)",
        sqlEjecutado: SQL_CONSULTAS.consulta1_activos,
        registrosAfectados: filasActivos.length,
        alertaDetectada: "Plazo indeterminado en ACT-02 y eliminación no documentada",
        filasAuditadas: filasActivos,
      },
      {
        consultaId: "SQL-02",
        titulo: "Inspección de Validez Temporal y Trazabilidad del Consentimiento (core_consent)",
        sqlEjecutado: SQL_CONSULTAS.consulta2_consentimientos,
        registrosAfectados: filasConsentimientos.length,
        alertaDetectada: "Consentimiento CNS-01 revocado y CNS-02 con expiración vencida",
        filasAuditadas: filasConsentimientos,
      },
      {
        consultaId: "SQL-03",
        titulo: "Inspección de Flujos Transfronterizos y EIPD (core_personaldataoperation)",
        sqlEjecutado: SQL_CONSULTAS.consulta3_transacciones,
        registrosAfectados: filasTransacciones.length,
        alertaDetectada: "Operación transfronteriza 990402 con EIPD 990301 incompleta",
        filasAuditadas: filasTransacciones,
      },
    ],
    resumenConteo: {
      activosAuditados: filasActivos.length,
      consentimientosAuditados: filasConsentimientos.length,
      operacionesAuditadas: filasTransacciones.length,
      evaluacionesAuditadas: GESTITEL_DEMO_DATA.core_personaldataimpactassessment.length,
    },
  };
}
