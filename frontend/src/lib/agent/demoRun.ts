// Guion de demostración de una ejecución del agente (datos sintéticos UNSA).
// Emite exactamente los mismos eventos que emitirá el backend real.

import type { AgentEvent } from "./events";

export const DEMO_PROMPT =
  "Prepara la revisión por la dirección de diciembre para el Rector. Quiero saber qué está peor que el mes pasado y qué decisiones hay que pedirle.";

export interface DocSection {
  id: string;
  title: string;
}

export const REVIEW_SECTIONS: DocSection[] = [
  { id: "s1", title: "1. Objetivo, alcance y usuarios" },
  { id: "s2", title: "2. Documentos de referencia" },
  { id: "s3", title: "3. Estado de los objetivos de privacidad" },
  { id: "s4", title: "4. Tendencias y causas" },
  { id: "s5", title: "5. Decisiones solicitadas a la dirección" },
  { id: "s6", title: "6. Validez y gestión del documento" },
];

/** Cada paso: espera (ms) antes de emitir el evento */
export const DEMO_SCRIPT: [number, AgentEvent][] = [
  [500, { type: "thinking", text: "La revisión por la dirección (ISO/IEC 27701:2025, cláusula 9.3) necesita el estado de los objetivos, las tendencias y las no conformidades abiertas." }],
  [900, { type: "thinking", text: "Primero calculo los 20 indicadores y los comparo con sus metas de core_dashboardtarget y con la foto de noviembre." }],
  [400, { type: "tool_start", id: "t1", name: "consultar_indicadores", args: 'periodo="2026-12"', kind: "read" }],
  [1100, { type: "tool_end", id: "t1", ms: 142, lines: ["20 indicadores calculados", "6 en rojo · 11 en alerta · 3 en meta", "2 empeoraron de estado respecto a noviembre"] }],
  [300, { type: "doc_section", sectionId: "s1", text: "Presentar a la alta dirección el desempeño del Sistema de Gestión de Privacidad de la Información (PIMS) de la UNSA en diciembre de 2026, como entrada para la revisión por la dirección. Alcanza a todos los activos de datos personales registrados en el PIMS. Lo usan el Rector, el Oficial de Protección de Datos y los propietarios de procesos." }],
  [200, { type: "doc_section", sectionId: "s2", text: "ISO/IEC 27701:2025, cláusulas 6.2, 9.1, 9.3 y 10.2 · Ley N.° 29733 de Protección de Datos Personales y su Reglamento · Política de seguridad de la información, sección 4.1 «Objetivos y medición» · Metas del Dashboard Ejecutivo del PIMS." }],
  [500, { type: "thinking", text: "Consentimientos y capacitación son los que más cayeron. Antes de escribir causas reviso qué registros explican cada uno." }],
  [300, { type: "tool_start", id: "t2", name: "detalle_indicador", args: '"consent_active_rate"', kind: "read" }],
  [1000, { type: "tool_end", id: "t2", ms: 88, lines: ["412 consentimientos · 116 vencidos o revocados sin reemplazo", "71 % de los vencidos: activo «Sistema académico de matrícula»", "Sin datos personales: solo conteos y códigos de activo (Anexo 05)"] }],
  [300, { type: "tool_start", id: "t3", name: "ver_tendencia", args: "kpis=[consent, training] meses=6", kind: "read" }],
  [900, { type: "tool_end", id: "t3", ms: 63, lines: ["Consentimientos: 88,0 → 71,8 % (−3,2 pts/mes)", "Capacitación: 78 → 64 % · proyección feb 2027: 58 %"] }],
  [300, { type: "doc_section", sectionId: "s3", text: "De 20 indicadores, 3 cumplen su meta, 11 están en alerta y 6 en rojo. El cumplimiento global es 63,4 % frente a una meta de 80 %. Los indicadores en rojo son: consentimientos vigentes, capacitación completada, documentos vigentes, personal sin capacitación, controles sin riesgo asociado y cobertura de evaluación de riesgos." }],
  [400, { type: "thinking", text: "Si la capacitación baja justo donde ocurren los incidentes, eso es una decisión para la dirección y no solo un dato. Lo verifico cruzando ambos módulos." }],
  [300, { type: "tool_start", id: "t4", name: "cruzar_indicadores", args: "incidentes × capacitación", kind: "read" }],
  [1000, { type: "tool_end", id: "t4", ms: 104, lines: ["4 de los 5 incidentes del trimestre ocurrieron en áreas con capacitación menor al 50 %"] }],
  [300, { type: "tool_start", id: "t5", name: "rellenar_plantilla", args: '"Revisión por la dirección" §4–6', kind: "draft" }],
  [600, { type: "doc_section", sectionId: "s4", text: "Los consentimientos vigentes bajan desde julio a un ritmo de 3,2 puntos por mes. El 71 % de los vencidos corresponde al sistema académico de matrícula, cuyo formulario no pide renovar el consentimiento al cambiar de semestre. La capacitación completada cayó de 78 % a 64 % y, en el mismo trimestre, cuatro de los cinco incidentes ocurrieron en áreas con menos de la mitad del personal capacitado." }],
  [400, { type: "doc_section", sectionId: "s5", text: "Se solicita a la dirección: (1) aprobar la campaña de renovación de consentimientos del sistema de matrícula antes del inicio del semestre 2027-I; (2) declarar obligatoria la capacitación en privacidad para el personal que trata datos personales, con plazo de 30 días desde su ingreso; (3) asignar un propietario a cada documento vencido del PIMS." }],
  [300, { type: "doc_section", sectionId: "s6", text: "Este documento es válido hasta la siguiente revisión por la dirección. Su propietario es el Oficial de Protección de Datos, que lo actualiza cada mes con los datos del Agente de Indicadores." }],
  [200, { type: "tool_end", id: "t5", ms: 2310, lines: ["Borrador v0.3 generado · 6 secciones", "12 cifras enlazadas a su consulta de evidencia"] }],
  [300, { type: "tool_start", id: "t6", name: "proponer_medida_correctiva", args: '"MC-2026-014"', kind: "write" }],
  [700, { type: "tool_end", id: "t6", ms: 51, lines: ["Renovar consentimientos de matrícula antes del 15/01/2027", "Espera tu aprobación antes de escribir en el PIMS"] }],
  [100, { type: "approval", id: "MC-2026-014", title: "Registrar la medida correctiva MC-2026-014", detail: "Consentimientos vencidos en matrícula · se avisará al Agente de Acciones Correctivas (G6)" }],
  [400, { type: "answer", text: "El borrador del informe ya está listo. Lo más importante para el Rector: **los consentimientos vigentes bajaron a 71,8 %** (meta 90 %), casi todo por el sistema de matrícula, y **la capacitación cayó a 64 %**, justo en las áreas donde ocurren los incidentes.\n\nPropongo pedirle tres decisiones (sección 5) y dejé arriba la medida correctiva MC-2026-014 para que la revises." }],
  [0, { type: "done" }],
];

/** Respuesta corta para preguntas libres mientras no existe el backend real */
export function quickScript(prompt: string): [number, AgentEvent][] {
  return [
    [400, { type: "thinking", text: "Busco qué indicadores tienen relación con la pregunta y reviso su evolución." }],
    [300, { type: "tool_start", id: "q1", name: "consultar_indicadores", args: "filtro por la pregunta", kind: "read" }],
    [900, { type: "tool_end", id: "q1", ms: 131, lines: ["20 indicadores calculados", "3 relacionados con la pregunta"] }],
    [300, { type: "tool_start", id: "q2", name: "ver_tendencia", args: "meses=6", kind: "read" }],
    [800, { type: "tool_end", id: "q2", ms: 58, lines: ["Tendencia de julio a diciembre calculada"] }],
    [
      300,
      {
        type: "answer",
        text: `**Modo demostración.** Pregunta recibida: «${prompt}».\n\nEn esta versión el agente responde con datos de ejemplo. Cuando se conecte a la base del PIMS, Gemini elegirá las herramientas según tu pregunta y responderá con los datos reales.`,
      },
    ],
    [0, { type: "done" }],
  ];
}
