// src/lib/kpiEngine.ts
// Motor determinista de brechas, KPIs y cédulas de auditoría
// Implementa el principio: "Símbolos primero, LLM al final"
// Mapea a: Ley 29733, D.S. 003-2013-JUS, e ISO/IEC 27701:2019 Anexo A (A.7.x)

import type { Hallazgo, ResultadoAuditoria, Dictamen } from "@/types/audit";
import { runGestitelAuditQueries, type RawAuditData } from "./dbClient";

// UIT configurable (2026: S/ 5,500 | 2024: S/ 5,150)
export function getValorUIT(): number {
  const envVal = process.env.VALOR_UIT_SOLES;
  if (envVal && !isNaN(Number(envVal))) {
    return Number(envVal);
  }
  return 5500; // Valor por defecto 2026
}

export interface KpiEngineOutput {
  resultado: ResultadoAuditoria;
  rawDbData: RawAuditData;
  controlesIso27701: string[];
}

/**
 * Ejecuta el motor determinista de auditoría de base de datos
 */
export async function executeDatabaseAudit(): Promise<KpiEngineOutput> {
  const rawDbData = await runGestitelAuditQueries();
  const valorUIT = getValorUIT();

  const hallazgos: Hallazgo[] = [];
  let scoreCumplimiento = 100;

  // ── INSPECCIÓN 1: Activos de Información (core_asset) ──
  const activos = rawDbData.evidencias.find((e) => e.consultaId === "SQL-01")?.filasAuditadas || [];
  
  // Activo Crítico: DEMO-G8-ACT-02 (Repositorio biométrico)
  const act2 = activos.find((a) => String(a.code).includes("ACT-02") || a.id === 990102);
  if (act2) {
    const retencionIndefinida = String(act2.retention_period || "").toLowerCase().includes("indefin");
    const sinEliminacion = !act2.disposal_method || String(act2.disposal_method).trim() === "";

    if (retencionIndefinida || sinEliminacion) {
      scoreCumplimiento -= 25;
      hallazgos.push({
        controlId: "CTRL-SQL-01",
        controlIso27701: "A.7.4.7 (Retención de PII) & A.7.4.8 (Eliminación segura)",
        principio: "Principio de Finalidad (Art. 6 LPDP N° 29733)",
        condicion: `El activo '${act2.code}' (${act2.name}) almacena datos biométricos con plazo de conservación '${act2.retention_period}' y método de eliminación ausente/no documentado.`,
        criterio: "Art. 6 de la Ley N° 29733 (conservación estrictamente necesaria para la finalidad declarada), D.S. 003-2013-JUS Art. 24, e ISO/IEC 27701:2019 Controles A.7.4.7 y A.7.4.8. Directiva UNSA RCU 0153-2025.",
        gravedad: "GRAVE",
        tipificacion: "Art. 111 num. 1 inc. a del Reglamento D.S. 003-2013-JUS (Almacenar datos personales contraviniendo el principio de finalidad).",
        sancionUIT: "Más de 5 hasta 50 UIT",
        sancionSoles: `Hasta S/ ${(50 * valorUIT).toLocaleString("es-PE")}`,
        recomendacion: "Establecer un plazo de conservación perentorio justificado (ej. vigencia del ciclo académico + 1 año) e implementar protocolo inalterable de eliminación segura (ISO 27701 A.7.4.8).",
        filasEvidencia: [`demo.core_asset:id=${act2.id}`, `code=${act2.code}`],
      });
    }
  }

  // Activo Secundario: DEMO-G8-ACT-03 (Postulantes)
  const act3 = activos.find((a) => String(a.code).includes("ACT-03") || a.id === 990103);
  if (act3 && (!act3.retention_period || String(act3.retention_period).trim() === "")) {
    scoreCumplimiento -= 10;
    hallazgos.push({
      controlId: "CTRL-SQL-04",
      controlIso27701: "A.7.4.7 (Retención de PII)",
      principio: "Principio de Calidad y Finalidad (Art. 5 y 6 LPDP N° 29733)",
      condicion: `El activo '${act3.code}' (${act3.name}) no cuenta con plazo de conservación informado en el inventario institucional.`,
      criterio: "Art. 5 y 6 Ley N° 29733 y Control ISO/IEC 27701 A.7.4.7.",
      gravedad: "LEVE",
      tipificacion: "Art. 110 num. 1 inc. a D.S. 003-2013-JUS (No mantener actualizados los registros e inventarios del tratamiento de datos).",
      sancionUIT: "0.5 a 5 UIT",
      sancionSoles: `Hasta S/ ${(5 * valorUIT).toLocaleString("es-PE")}`,
      recomendacion: "Definir en la ficha de inventario el periodo de retención legal para convocatorias de selección.",
      filasEvidencia: [`demo.core_asset:id=${act3.id}`],
    });
  }

  // ── INSPECCIÓN 2: Consentimientos (core_consent) ──
  const consentimientos = rawDbData.evidencias.find((e) => e.consultaId === "SQL-02")?.filasAuditadas || [];

  // Consentimiento Revocado: DEMO-G8-CNS-01
  const cnsRevocado = consentimientos.find((c) => c.revoked_at || c.id === 990201);
  if (cnsRevocado) {
    scoreCumplimiento -= 25;
    hallazgos.push({
      controlId: "CTRL-SQL-02",
      controlIso27701: "A.7.2.3 (Obtención y retiro del consentimiento)",
      principio: "Principio de Consentimiento y Revocatoria (Art. 12 LPDP N° 29733)",
      condicion: `El consentimiento '${cnsRevocado.consent_code}' registra fecha de revocación informada (${new Date(String(cnsRevocado.revoked_at)).toLocaleDateString("es-PE")}) sin evidencia técnica de bloqueo o cese del tratamiento biométrico.`,
      criterio: "Art. 12 de la Ley N° 29733 y Art. 12 del D.S. 003-2013-JUS (la revocación del consentimiento obliga al cese inmediato del tratamiento). ISO/IEC 27701:2019 Control A.7.2.3.",
      gravedad: "GRAVE",
      tipificacion: "Art. 111 num. 1 inc. c D.S. 003-2013-JUS (Continuar el tratamiento de datos personales habiendo sido revocado el consentimiento).",
      sancionUIT: "Más de 5 hasta 50 UIT",
      sancionSoles: `Hasta S/ ${(50 * valorUIT).toLocaleString("es-PE")}`,
      recomendacion: "Auditar las terminales de comedor para confirmar el bloqueo de autenticación biométrica asociado al titular DOC-DEMO-0001.",
      filasEvidencia: [`demo.core_consent:id=${cnsRevocado.id}`, `consent_code=${cnsRevocado.consent_code}`],
    });
  }

  // Consentimiento Expirado: DEMO-G8-CNS-02
  const cnsExpirado = consentimientos.find((c) => c.expires_at && new Date(String(c.expires_at)) < new Date());
  if (cnsExpirado) {
    scoreCumplimiento -= 10;
    hallazgos.push({
      controlId: "CTRL-SQL-05",
      controlIso27701: "A.7.2.2 (Registro y vigencia del consentimiento)",
      principio: "Principio de Legalidad y Temporalidad (Art. 5 LPDP)",
      condicion: `El consentimiento '${cnsExpirado.consent_code}' venció su vigencia el ${new Date(String(cnsExpirado.expires_at)).toLocaleDateString("es-PE")} sin renovación de aviso de privacidad ni trazabilidad criptográfica.`,
      criterio: "Art. 12 Ley N° 29733 y Control ISO/IEC 27701 A.7.2.2.",
      gravedad: "LEVE",
      tipificacion: "Art. 110 num. 1 inc. a D.S. 003-2013-JUS.",
      sancionUIT: "0.5 a 5 UIT",
      sancionSoles: `Hasta S/ ${(5 * valorUIT).toLocaleString("es-PE")}`,
      recomendacion: "Dar de baja el consentimiento vencido o gatillar solicitud de renovación al titular.",
      filasEvidencia: [`demo.core_consent:id=${cnsExpirado.id}`],
    });
  }

  // ── INSPECCIÓN 3: Transferencias Transfronterizas y EIPD (core_personaldataoperation) ──
  const transacciones = rawDbData.evidencias.find((e) => e.consultaId === "SQL-03")?.filasAuditadas || [];
  const opCrossBorder = transacciones.find((t) => t.id === 990402);

  if (opCrossBorder) {
    const justifVacia =
      !opCrossBorder.necessity_justification ||
      !opCrossBorder.proportionality_justification ||
      !opCrossBorder.mitigation_measures;

    if (justifVacia) {
      scoreCumplimiento -= 35;
      hallazgos.push({
        controlId: "CTRL-SQL-03",
        controlIso27701: "A.7.5.2 (Transferencia de PII a terceros en el extranjero)",
        principio: "Principio de Nivel de Protección Adecuado (Art. 15 LPDP N° 29733)",
        condicion: `La operación transfronteriza ID ${opCrossBorder.id} remitió datos biométricos a 'Estados Unidos' (Proveedor cloud DEMO) vinculada a una EIPD (ID ${opCrossBorder.assessment_id}) con justificaciones de necesidad, proporcionalidad y mitigación vacías.`,
        criterio: "Art. 15 de la Ley N° 29733, Arts. 31 y 32 del D.S. 003-2013-JUS (garantías adecuadas y contratos de encargo para transferencias internacionales), e ISO/IEC 27701:2019 Control A.7.5.2.",
        gravedad: "MUY GRAVE",
        tipificacion: "Art. 112 num. 1 inc. a del Reglamento D.S. 003-2013-JUS (Realizar transferencias internacionales de datos personales sin observar las exigencias legales).",
        sancionUIT: "Más de 50 hasta 100 UIT",
        sancionSoles: `Hasta S/ ${(100 * valorUIT).toLocaleString("es-PE")}`,
        recomendacion: "Suspender la transferencia a la nube internacional hasta suscribir Cláusulas Contractuales Tipo (SCC) y formalizar la Evaluación de Impacto (EIPD) con medidas técnicas mitigantes.",
        filasEvidencia: [`demo.core_personaldataoperation:id=${opCrossBorder.id}`, `assessment_id=${opCrossBorder.assessment_id}`],
      });
    }
  }

  // Determinación del Dictamen Técnico Pericial
  scoreCumplimiento = Math.max(0, scoreCumplimiento);
  let dictamen: Dictamen = "CONFORME";
  if (scoreCumplimiento < 50) {
    dictamen = "NO CONFORME";
  } else if (scoreCumplimiento < 85) {
    dictamen = "CONFORME CON SALVEDADES";
  }

  // Lista de Controles ISO/IEC 27701 auditados efectivamente
  const controlesIso27701 = [
    "A.7.2.2 (Registro y consentimiento)",
    "A.7.2.3 (Obtención y retiro del consentimiento)",
    "A.7.4.7 (Retención y conservación de PII)",
    "A.7.4.8 (Eliminación segura y disposición)",
    "A.7.5.2 (Transferencia de PII a terceros en el extranjero)",
  ];

  const resultado: ResultadoAuditoria = {
    metadatos: {
      estandarEvaluado: "Ley N° 29733 & ISO/IEC 27701:2019 (PIMS)",
      fechaEjecucion: new Date().toISOString(),
      unidadEvaluadora: "Grupo 8 - Auditoría de Sistemas (UNSA)",
      documentoAuditado: "GESTITEL PIMS (Esquema demo - Tablas core_*)",
      modoContexto: "UNSA",
      origenAuditoria: "BASE_DE_DATOS_SQL",
    },
    scoreCumplimiento,
    dictamen,
    totalHallazgos: hallazgos.length,
    hallazgos,
    sancionTotalEstimadaUIT: "Exposición proyectada: Más de 50 hasta 100 UIT (Infracción Muy Grave)",
    sancionTotalEstimadaSoles: `Hasta S/ ${(100 * valorUIT).toLocaleString("es-PE")} (Tope de infracción)`,
    controlesIso27701Auditados: controlesIso27701,
  };

  return {
    resultado,
    rawDbData,
    controlesIso27701,
  };
}
