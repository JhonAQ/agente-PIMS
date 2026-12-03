// Guion de demostración de una ejecución del agente (datos sintéticos UNSA).
// Emite exactamente los mismos eventos que emitirá el backend real.

import type { AgentEvent } from "./events";

/** Pedido del botón «Analizar el mes» en Resumen */
export const ANALYSIS_PROMPT = "Analiza los indicadores de diciembre y propón medidas correctivas para los críticos sin medida abierta.";

export const DEMO_PROMPT =
  "Prepara la revisión por la dirección de diciembre para el Rector. Quiero saber qué está peor que el mes pasado y qué decisiones hay que pedirle.";

/** Cada paso: espera (ms) antes de emitir el evento */
export const DEMO_SCRIPT: [number, AgentEvent][] = [
  [500, { type: "thinking", text: "La revisión por la dirección (ISO/IEC 27701:2025, cláusula 9.3) necesita el estado de los objetivos, las tendencias y las no conformidades abiertas." }],
  [900, { type: "thinking", text: "Primero calculo los 20 indicadores y los comparo con sus metas de core_dashboardtarget y con la foto de noviembre." }],
  [400, { type: "tool_start", id: "t1", name: "consultar_indicadores", args: 'periodo="2026-12"', kind: "read" }],
  [1100, { type: "tool_end", id: "t1", ms: 142, lines: ["20 indicadores calculados", "6 en rojo · 11 en alerta · 3 en meta", "2 empeoraron de estado respecto a noviembre"] }],
  [300, { type: "doc_section", sectionId: "obj", text: "El propósito de este informe es presentar a la alta dirección el desempeño del sistema de gestión de privacidad de la información (PIMS) de la UNSA en diciembre de 2026, como entrada para la revisión por la dirección (ISO/IEC 27701:2025, cláusula 9.3). Alcanza a todos los activos de datos personales registrados en el PIMS. Los usuarios de este documento son el Consejo Universitario, el Oficial de Protección de Datos Personales y los propietarios de procesos." }],
  [200, { type: "doc_section", sectionId: "a", text: "De las seis medidas correctivas registradas desde la revisión anterior, una se cerró con eficacia verificada (MC-2026-009, accesos fallidos al PIMS: bajaron de 6 a 3 por mes), una sigue en curso dentro de plazo (MC-2026-011, respuesta a solicitudes ARCO, vence el 20/12/2026) y cuatro esperan aprobación porque se proponen en esta revisión." }],
  [200, { type: "doc_section", sectionId: "b", text: "Cuestiones internas: el inicio del semestre 2027-I en marzo renovará la matrícula de unos 28 000 estudiantes, y con ella el tratamiento de sus datos personales en el sistema académico. Cuestiones externas: la Autoridad Nacional de Protección de Datos Personales mantiene la fiscalización de universidades públicas sobre el consentimiento y los plazos de los derechos ARCO (Ley N.° 29733)." }],
  [200, { type: "doc_section", sectionId: "c", text: "Estudiantes y postulantes esperan que se respeten los plazos de los derechos ARCO y que el consentimiento se pida de forma clara. Los docentes y el personal administrativo necesitan capacitación práctica sobre lo que pueden hacer con los datos que tratan. No se registraron nuevas partes interesadas en el periodo." }],
  [500, { type: "thinking", text: "Consentimientos y capacitación son los que más cayeron. Antes de escribir causas reviso qué registros explican cada uno." }],
  [300, { type: "tool_start", id: "t2", name: "detalle_indicador", args: '"consent_active_rate"', kind: "read" }],
  [1000, { type: "tool_end", id: "t2", ms: 88, lines: ["412 consentimientos · 116 vencidos o revocados sin reemplazo", "71 % de los vencidos: activo «Sistema académico de matrícula»", "Sin datos personales: solo conteos y códigos de activo (Anexo 05)"] }],
  [300, { type: "tool_start", id: "t3", name: "ver_tendencia", args: "kpis=[consent, training] meses=6", kind: "read" }],
  [900, { type: "tool_end", id: "t3", ms: 63, lines: ["Consentimientos: 88,0 → 71,8 % (−3,2 pts/mes)", "Capacitación: 78 → 64 % · proyección feb 2027: 58 %"] }],
  [400, { type: "thinking", text: "Si la capacitación baja justo donde ocurren los incidentes, eso es una decisión para la dirección y no solo un dato. Lo verifico cruzando ambos módulos." }],
  [300, { type: "tool_start", id: "t4", name: "cruzar_indicadores", args: "incidentes × capacitación", kind: "read" }],
  [1000, { type: "tool_end", id: "t4", ms: 104, lines: ["4 de los 5 incidentes del trimestre ocurrieron en áreas con capacitación menor al 50 %"] }],
  [300, { type: "doc_section", sectionId: "d", text: "De los 20 indicadores del PIMS, 3 cumplen su meta, 11 están en alerta y 6 en estado crítico. El cumplimiento global es 63,4 % frente a una meta de 80 %. En rojo están los consentimientos vigentes (71,8 %), la capacitación completada (64 %), los documentos vigentes (78 %), el personal sin capacitación, los controles sin riesgo asociado y la cobertura de evaluación de riesgos. Las no conformidades del periodo y las acciones de auditoría se resumen en la sección 3.1; la Tabla 1 muestra todos los resultados del seguimiento y medición. Los consentimientos vigentes bajan desde julio a un ritmo de 3,2 puntos por mes. El 71 % de los vencidos corresponde al sistema académico de matrícula, cuyo formulario no pide renovar el consentimiento al cambiar de semestre. La capacitación completada cayó de 78 % a 64 % y, en el mismo trimestre, cuatro de los cinco incidentes ocurrieron en áreas con menos de la mitad del personal capacitado." }],
  [300, { type: "tool_start", id: "t5", name: "rellenar_plantilla", args: '"Revisión por la dirección" §1–3.8', kind: "draft" }],
  [400, { type: "doc_section", sectionId: "e", text: "En el periodo se atendieron 37 solicitudes ARCO; el 96 % dentro del plazo legal, pero el tiempo promedio de respuesta subió a 11,2 días. No se recibieron reclamos ante la Autoridad Nacional de Protección de Datos Personales. Las consultas al buzón de privacidad se refieren sobre todo al uso de fotos y datos de contacto en la matrícula." }],
  [300, { type: "doc_section", sectionId: "f", text: "La cobertura de tratamiento de riesgos llegó a 86 % y los riesgos crónicos bajaron a uno. Persisten dos debilidades: la evaluación de riesgos no cubre todos los activos de datos personales y hay controles aplicables de la declaración de aplicabilidad sin un riesgo que los justifique (MC-2026-017)." }],
  [200, { type: "doc_section", sectionId: "g", text: "Pedir la renovación del consentimiento dentro del flujo de matrícula, en lugar de campañas aparte; vincular la capacitación al alta de usuarios con acceso a datos personales; y asignar un propietario y una fecha de revisión a cada documento del PIMS, para que el aviso de vencimiento sea automático." }],
  [400, { type: "doc_section", sectionId: "dec", text: "Se solicita a la dirección: (1) aprobar la campaña de renovación de consentimientos del sistema de matrícula antes del inicio del semestre 2027-I; (2) declarar obligatoria la capacitación en privacidad para el personal que trata datos personales, con plazo de 30 días desde su ingreso; (3) asignar un propietario a cada documento vencido del PIMS." }],
  [200, { type: "tool_end", id: "t5", ms: 2310, lines: ["Borrador 0.1 generado · 9 secciones sobre Plantilla_en_blanco", "12 cifras enlazadas a su consulta de evidencia"] }],
  [300, { type: "tool_start", id: "t6", name: "proponer_medida_correctiva", args: '"MC-2026-014"', kind: "write" }],
  [700, { type: "tool_end", id: "t6", ms: 51, lines: ["Renovar consentimientos de matrícula antes del 15/01/2027", "Espera tu aprobación antes de escribir en el PIMS"] }],
  [100, { type: "approval", id: "MC-2026-014", title: "Registrar la medida correctiva MC-2026-014", detail: "Consentimientos vencidos en matrícula · se avisará al Agente de Acciones Correctivas (G6)" }],
  [400, { type: "answer", text: "El borrador del informe ya está listo. Lo más importante para el Rector: **los consentimientos vigentes bajaron a 71,8 %** (meta 90 %), casi todo por el sistema de matrícula, y **la capacitación cayó a 64 %**, justo en las áreas donde ocurren los incidentes.\n\nPropongo pedirle tres decisiones (sección 3.8) y dejé arriba la medida correctiva MC-2026-014 para que la revises." }],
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

/** Guiones de las otras plantillas (modo demostración o plan B sin Gemini) */
export const DOC_SCRIPTS: Record<string, { prompt: string; script: [number, AgentEvent][] }> = {
  "politica-4-1": {
    prompt: "Rellena la sección 4.1 «Objetivos y medición» de la Política de seguridad con los 20 indicadores y sus metas.",
    script: [
      [400, { type: "thinking", text: "La sección 4.1 de la política pide objetivos medibles, quién los mide y cada cuánto. Los objetivos ya existen como metas en core_dashboardtarget." }],
      [300, { type: "tool_start", id: "p1", name: "consultar_indicadores", args: "metas=core_dashboardtarget", kind: "read" }],
      [900, { type: "tool_end", id: "p1", ms: 96, lines: ["20 metas leídas con su umbral de alerta", "5 dominios: riesgos, cumplimiento, documentos y derechos, datos personales, seguridad"] }],
      [300, { type: "tool_start", id: "p2", name: "rellenar_plantilla", args: '"Política de seguridad" §4.1', kind: "draft" }],
      [500, { type: "doc_section", sectionId: "obj41", text: "Los objetivos específicos del PIMS se expresan como los 20 indicadores del Dashboard Ejecutivo, agrupados en cinco dominios: riesgos, cumplimiento y auditoría, documentos y derechos de los titulares, datos personales y capacitación, y seguridad. Cada objetivo tiene una meta y un umbral de alerta registrados en el PIMS; el Agente de Indicadores los calcula cada mes, guarda una foto mensual de los resultados y avisa cuando un indicador cruza su umbral. La Tabla 1 resume cada objetivo, su meta y su método de medición." }],
      [400, { type: "tool_end", id: "p2", ms: 1420, lines: ["Sección 4.1 y Tabla 1 (20 objetivos) redactadas"] }],
      [300, { type: "answer", text: "Listo: la sección **4.1 Objetivos y medición** ya tiene los 20 objetivos con su meta, método de medición y frecuencia. Revísala y, si estás de acuerdo, publícala en el PIMS." }],
      [0, { type: "done" }],
    ],
  },
  "plan-capacitacion": {
    prompt: "Genera el plan de capacitación y concienciación 2027 a partir de los indicadores y los incidentes.",
    script: [
      [400, { type: "thinking", text: "El plan debe priorizar a quienes tratan datos personales y no están capacitados. Cruzo capacitación por área con los incidentes del trimestre." }],
      [300, { type: "tool_start", id: "c1", name: "detalle_indicador", args: '"training_completion_rate"', kind: "read" }],
      [900, { type: "tool_end", id: "c1", ms: 77, lines: ["Capacitación completada: 64 % (meta 90 %)", "Áreas más bajas: Matrícula 41 %, Admisión 45 %, OTI 58 %"] }],
      [300, { type: "tool_start", id: "c2", name: "cruzar_indicadores", args: "incidentes × capacitación", kind: "read" }],
      [900, { type: "tool_end", id: "c2", ms: 104, lines: ["4 de los 5 incidentes del trimestre en áreas con capacitación < 50 %"] }],
      [300, { type: "tool_start", id: "c3", name: "rellenar_plantilla", args: '"Plan de capacitación y concienciación" 2027', kind: "draft" }],
      [500, { type: "doc_section", sectionId: "cap", text: "Se prioriza al personal de Matrícula (41 % capacitado), Admisión (45 %) y la Oficina de Tecnologías de la Información (58 %), porque en esas áreas ocurrieron cuatro de los cinco incidentes del último trimestre. La meta es llegar a 90 % de capacitación completada antes del inicio del semestre 2027-I." }],
      [400, { type: "doc_section", sectionId: "conc", text: "La concienciación se concentra en enero y febrero, antes de la matrícula, y se mantiene con mensajes bimestrales. Los temas salen de los indicadores en alerta: renovación del consentimiento, plazos de los derechos ARCO y reporte de incidentes." }],
      [400, { type: "tool_end", id: "c3", ms: 1630, lines: ["Plan 2027: 5 cargos prioritarios y calendario de 6 métodos"] }],
      [300, { type: "answer", text: "El **plan de capacitación 2027** está listo: prioriza Matrícula, Admisión y OTI, donde se concentran los incidentes, y concentra la concienciación antes de la matrícula 2027-I." }],
      [0, { type: "done" }],
    ],
  },
};
