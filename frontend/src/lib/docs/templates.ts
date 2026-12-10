// Recreaciones de las plantillas del curso. Texto y estructura tomados de:
//   Plantilla_en_blanco.docx, Politica_de_seguridad_de_la_informacion_ES.docx,
//   Plan_de_capacitacion_y_concienciacion_ES.docx y Apendice_Formulario_para_medidas_correctivas_ES.docx
// adaptados a ISO/IEC 27701:2025 (sistema de gestión de privacidad de la información, PIMS).

import type { Block, DocDef, Organization } from "./types";
import type { CorrectiveAction } from "@/lib/agent/demoData";
import { formatKpi, type EvaluatedKpi } from "@/lib/indicadores/catalog";

export interface DocContext {
  org: Organization;
  kpis: EvaluatedKpi[];
  actions: CorrectiveAction[];
  /** Para el formulario de medida correctiva */
  action?: CorrectiveAction;
  /** Plantillas subidas por el usuario (ya convertidas a nuestro modelo) */
  templates?: Record<string, DocDef>;
}

export const DEFAULT_ORG: Organization = {
  name: "Universidad Nacional de San Agustín de Arequipa",
  shortName: "UNSA",
  logo: "",
  codePattern: "PIMS-{tipo}-{año}-{n}",
  confidentiality: "Uso interno",
  roles: {
    topManagement: "Consejo Universitario",
    dpo: "Oficial de Protección de Datos Personales",
    security: "Responsable de Seguridad de la Información",
    training: "Jefe de la Oficina de Recursos Humanos",
  },
  people: { dpo: "Jhonatan" },
};

const STATE_LABEL = { ok: "En meta", warn: "Alerta", crit: "Crítico" } as const;
const meta = (k: EvaluatedKpi) => (k.lowerIsBetter ? "≤ " : "≥ ") + formatKpi(k.target, k.unit);

const validity = (ctx: DocContext, owner: string, criteria: string[]): Block[] => [
  { t: "p", text: "Este documento es válido hasta el {validez}." },
  { t: "p", text: `El propietario de este documento es el ${owner}, que debe verificar, y si es necesario actualizar, el documento por lo menos una vez al año.` },
  { t: "p", text: "Al evaluar la efectividad y adecuación de este documento, es necesario tener en cuenta los siguientes criterios:" },
  { t: "ul", items: criteria },
  { t: "signature", role: owner, name: ctx.org.people.dpo },
];

/* ───────────── Informe de revisión por la dirección (Plantilla en blanco) ───────────── */

export function reviewReport(ctx: DocContext): DocDef {
  const { org, kpis, actions } = ctx;
  const sections = [
    { id: "obj", title: "1. Objetivo, alcance y usuarios" },
    { id: "a", title: "3.1 Estado de las acciones de revisiones anteriores" },
    { id: "b", title: "3.2 Cambios en las cuestiones externas e internas" },
    { id: "c", title: "3.3 Cambios en las partes interesadas" },
    { id: "d", title: "3.4 Desempeño del sistema de gestión" },
    { id: "e", title: "3.5 Retroalimentación de las partes interesadas" },
    { id: "f", title: "3.6 Riesgos y plan de tratamiento" },
    { id: "g", title: "3.7 Oportunidades de mejora continua" },
    { id: "dec", title: "3.8 Decisiones de la dirección" },
  ];
  const ag = (id: string): Block => ({ t: "agent", id, hint: sections.find((s) => s.id === id)!.title });

  return {
    id: "informe-9-3",
    title: "Informe de revisión por la dirección",
    kind: "RD",
    clause: "9.3",
    template: "Plantilla_en_blanco.docx",
    orientation: "portrait",
    frontMatter: true,
    agentSections: sections,
    body: [
      { t: "h1", n: "1.", text: "Objetivo, alcance y usuarios" },
      ag("obj"),
      { t: "h1", n: "2.", text: "Documentos de referencia" },
      {
        t: "ul",
        items: [
          "Norma ISO/IEC 27701:2025, cláusulas 9.1, 9.2, 9.3 y 10",
          "Ley N.° 29733, Ley de Protección de Datos Personales, y su Reglamento",
          "Política de seguridad de la información, sección 4.1 «Objetivos y medición»",
          "Procedimiento para medidas correctivas",
          "Metodología de evaluación y tratamiento de riesgos",
          "Registro de indicadores del PIMS (Dashboard Ejecutivo)",
        ],
      },
      { t: "h1", n: "3.", text: "Revisión por la dirección del sistema de gestión de privacidad" },
      {
        t: "p",
        text: `La alta dirección (${org.roles.topManagement}) revisa el sistema de gestión de privacidad de la información de ${org.shortName} para asegurar su conveniencia, adecuación y eficacia. Las entradas de esta revisión siguen el orden de la cláusula 9.3.2 y se calcularon con los datos del PIMS.`,
      },
      { t: "h2", n: "3.1.", text: "Estado de las acciones de revisiones anteriores" },
      ag("a"),
      {
        t: "table",
        head: ["Acción", "Descripción", "Responsable", "Estado"],
        widths: [16, 44, 24, 16],
        rows: actions.map((a) => [a.id, a.title, a.owner, a.status === "propuesta" ? "Por aprobar" : a.status === "en_curso" ? "En curso" : a.status === "cerrada" ? "Cerrada (efectiva)" : "Rechazada"]),
      },
      { t: "h2", n: "3.2.", text: "Cambios en las cuestiones externas e internas" },
      ag("b"),
      { t: "h2", n: "3.3.", text: "Cambios en las necesidades y expectativas de las partes interesadas" },
      ag("c"),
      { t: "h2", n: "3.4.", text: "Información sobre el desempeño del sistema de gestión" },
      { ...(ag("d") as Extract<Block, { t: "agent" }>), evidence: [{ k: "compliance_global", label: "compliance_global" }, { k: "consent_active_rate", label: "core_consent · 412" }, { k: "training_completion_rate", label: "core_trainingassignment" }] },
      {
        t: "table",
        caption: "Tabla 1. Resultados del seguimiento y medición (cláusula 9.1)",
        head: ["Indicador", "Nov.", "Dic.", "Meta", "Estado"],
        widths: [46, 12, 12, 14, 16],
        rows: kpis.map((k) => [k.name, formatKpi(k.prev, k.unit), formatKpi(k.value, k.unit), meta(k), STATE_LABEL[k.state]]),
      },
      { t: "h2", n: "3.5.", text: "Retroalimentación de las partes interesadas" },
      ag("e"),
      { t: "h2", n: "3.6.", text: "Resultados de la evaluación de riesgos y estado del plan de tratamiento" },
      ag("f"),
      { t: "h2", n: "3.7.", text: "Oportunidades de mejora continua" },
      ag("g"),
      { t: "h2", n: "3.8.", text: "Decisiones y acciones de la dirección" },
      ag("dec"),
      { t: "h1", n: "4.", text: "Gestión de registros guardados en base a este documento" },
      {
        t: "table",
        head: ["Nombre del registro", "Ubicación de archivo", "Persona responsable del archivo", "Controles para la protección del registro", "Tiempo de retención"],
        widths: [22, 20, 20, 24, 14],
        compactHead: true,
        rows: [
          ["Informe de revisión por la dirección", "Módulo Documentos del PIMS", org.roles.dpo, "Acceso restringido a la alta dirección y al DPO; versiones inmutables", "5 años"],
          ["Acta de la reunión de revisión", "Secretaría General", "Secretario General", "Archivo físico con firma; copia digital en el PIMS", "5 años"],
        ],
      },
      { t: "h1", n: "5.", text: "Validez y gestión de documentos" },
      ...validity(ctx, org.roles.dpo, [
        "Cantidad de decisiones de la revisión anterior que no se implementaron en el plazo acordado.",
        "Indicadores del PIMS que permanecen en estado crítico durante dos revisiones seguidas.",
        "Hallazgos de auditoría sobre la revisión por la dirección.",
      ]),
    ],
  };
}

/* ───────────── Política de seguridad de la información (sección 4.1) ───────────── */

export function securityPolicy(ctx: DocContext): DocDef {
  const { org, kpis } = ctx;
  const r = org.roles;
  return {
    id: "politica-4-1",
    title: "Política de seguridad de la información",
    kind: "POL",
    clause: "6.2",
    template: "Politica_de_seguridad_de_la_informacion_ES.docx",
    orientation: "portrait",
    frontMatter: true,
    agentSections: [{ id: "obj41", title: "4.1 Objetivos y medición" }],
    body: [
      { t: "h1", n: "1.", text: "Objetivo, alcance y usuarios" },
      { t: "p", text: "El propósito de esta Política de alto nivel es definir el objetivo, dirección, principios y reglas básicas para la gestión de la seguridad de la información y la privacidad." },
      { t: "p", text: "Esta Política se aplica a todo el Sistema de gestión de privacidad de la información (PIMS), según se define en el documento del alcance del PIMS." },
      { t: "p", text: `Los usuarios de este documento son todos los empleados de ${org.name}, como también terceros externos a la organización.` },
      { t: "h1", n: "2.", text: "Documentos de referencia" },
      {
        t: "ul",
        items: [
          "Norma ISO/IEC 27701:2025, cláusulas 5.2 y 6.2",
          "Norma ISO/IEC 27001:2022, capítulos 5.2 y 5.3",
          "Documento sobre el alcance del PIMS",
          "Metodología de evaluación y tratamiento de riesgos",
          "Declaración de aplicabilidad",
          "Lista de obligaciones legales, normativas y contractuales (Ley N.° 29733 y su Reglamento)",
        ],
      },
      { t: "h1", n: "3.", text: "Terminología básica sobre seguridad de la información" },
      { t: "p", text: "Confidencialidad: característica de la información por la cual solo está disponible para personas o sistemas autorizados." },
      { t: "p", text: "Integridad: característica de la información por la cual solo es modificada por personas o sistemas autorizados y de una forma permitida." },
      { t: "p", text: "Disponibilidad: característica de la información por la cual solo pueden acceder las personas autorizadas cuando sea necesario." },
      { t: "p", text: "Datos personales: toda información sobre una persona natural que la identifica o la hace identificable (Ley N.° 29733)." },
      { t: "h1", n: "4.", text: "Gestión de la seguridad de la información y la privacidad" },
      { t: "h2", n: "4.1.", text: "Objetivos y medición" },
      {
        t: "p",
        text: `Los objetivos generales del PIMS son proteger los datos personales de estudiantes, docentes y personal, cumplir la Ley N.° 29733 y reducir el daño ocasionado por potenciales incidentes. El ${r.dpo} es el responsable de revisar estos objetivos generales y de establecer nuevos.`,
      },
      { t: "p", text: `Todos los objetivos deben ser revisados al menos una vez al año. ${org.name} medirá el cumplimiento de todos los objetivos con el Agente de Indicadores sobre los datos del PIMS, de forma mensual, y el ${r.dpo} analizará y evaluará los resultados y los reportará a la alta dirección (${r.topManagement}) como material para la revisión por parte de la Dirección.` },
      { t: "agent", id: "obj41", hint: "Objetivos medibles del PIMS" },
      {
        t: "table",
        caption: "Tabla 1. Objetivos de privacidad y método de medición",
        head: ["Objetivo (indicador)", "Meta", "Método de medición", "Frecuencia"],
        widths: [38, 12, 36, 14],
        rows: kpis.map((k) => [k.name, meta(k), `Calculado desde ${k.source.split(" ")[0]} del PIMS`, "Mensual"]),
      },
      { t: "h2", n: "4.2.", text: "Requisitos para la seguridad de la información" },
      { t: "p", text: "Esta Política, y todo el PIMS, deben cumplir los requisitos legales y normativos importantes para la organización en el ámbito de la seguridad de la información y la protección de datos personales, como también con las obligaciones contractuales." },
      { t: "h2", n: "4.3.", text: "Controles de seguridad de la información" },
      { t: "p", text: "El proceso de escoger los controles está definido en la metodología de evaluación y tratamiento de riesgos. Los controles seleccionados y su estado de implementación se detallan en la Declaración de aplicabilidad." },
      { t: "h2", n: "4.4.", text: "Responsabilidades" },
      {
        t: "ul",
        items: [
          `El ${r.security} es el responsable de garantizar que el PIMS sea implementado y mantenido de acuerdo con esta Política.`,
          `El ${r.dpo} es el responsable de la coordinación operativa del PIMS, como también de informar su desempeño.`,
          `La alta dirección (${r.topManagement}) debe revisar el PIMS al menos una vez por año o cada vez que se produzca una modificación significativa.`,
          `El ${r.training} implementará programas de capacitación y concienciación sobre privacidad.`,
          `Todos los incidentes o debilidades de seguridad deben ser informados al ${r.security}.`,
        ],
      },
      { t: "h2", n: "4.5.", text: "Comunicación de la Política" },
      { t: "p", text: `El ${r.dpo} debe asegurarse de que todos los empleados de ${org.name}, como también los participantes externos correspondientes, estén familiarizados con esta Política.` },
      { t: "h1", n: "5.", text: "Apoyo para la implementación del PIMS" },
      { t: "p", text: `A través del presente, la alta dirección (${r.topManagement}) declara que en la implementación y mejora continua del PIMS se contará con el apoyo de los recursos adecuados para lograr todos los objetivos establecidos en esta Política.` },
      { t: "h1", n: "6.", text: "Validez y gestión de documentos" },
      ...validity(ctx, r.dpo, [
        "Cantidad de empleados y participantes externos que cumplen una función en el PIMS pero que no están familiarizados con el presente documento.",
        "No cumplimiento del PIMS con las leyes y normas, las obligaciones contractuales y con los demás documentos internos de la organización.",
        "Ineficacia de la implementación y mantenimiento del PIMS.",
      ]),
    ],
  };
}

/* ───────────── Plan de capacitación y concienciación (hoja horizontal, sin portada) ───────────── */

const MONTHS_FULL = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export function trainingPlan(ctx: DocContext): DocDef {
  const { org } = ctx;
  const r = org.roles;
  const plan: [string, number[]][] = [
    ["Día informativo", [3]],
    ["Capacitación inicial", [1, 2, 8]],
    ["Capacitación habitual de empleados", [4, 7, 10]],
    ["Artículos en Intranet", [2, 5, 8, 11]],
    ["Mensajes de correo electrónico interno", [1, 3, 5, 7, 9, 11]],
    ["E-learning", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
  ];
  return {
    id: "plan-capacitacion",
    title: "Plan de capacitación y concienciación",
    kind: "PLC",
    clause: "7.2–7.3",
    template: "Plan_de_capacitacion_y_concienciacion_ES.docx",
    orientation: "landscape",
    frontMatter: false,
    heading: "Plan de capacitación y concienciación",
    agentSections: [
      { id: "cap", title: "Capacitación por cargo" },
      { id: "conc", title: "Métodos de concienciación" },
    ],
    body: [
      { t: "p", text: "Con el objetivo de preparar a ese personal para que pueda cumplir una función en la seguridad de la información y la protección de datos personales, se debe llevar a cabo la siguiente capacitación:" },
      { t: "agent", id: "cap", hint: "Prioridades de capacitación según indicadores e incidentes" },
      {
        t: "table",
        head: ["Cargo o nombre", "Conocimientos y habilidades necesarias", "Qué capacitación es necesaria", "Registro de implementación de capacitación necesaria", "¿Se han logrado los objetivos de la capacitación?", "Conocimientos, habilidades y experiencia logrados"],
        compactHead: true,
        rows: [
          ["Personal de la Oficina de Matrícula", "Tratamiento lícito y consentimiento (Ley 29733, art. 13)", "Curso de consentimiento y derechos ARCO (4 h)", "Módulo Capacitación del PIMS", "Pendiente", ""],
          ["Personal de Admisión", "Minimización y conservación de datos personales", "Curso de protección de datos en procesos de admisión (4 h)", "Módulo Capacitación del PIMS", "Pendiente", ""],
          ["Oficina de Tecnologías de la Información", "Gestión de incidentes y controles de acceso", "Taller de respuesta a incidentes de privacidad (6 h)", "Módulo Capacitación del PIMS", "Pendiente", ""],
          ["Secretaría General (ARCO)", "Atención de solicitudes ARCO en plazo", "Taller de atención de derechos ARCO (3 h)", "Módulo Capacitación del PIMS", "En curso", ""],
          ["Personal nuevo con acceso a datos", "Fundamentos de privacidad", "Inducción en privacidad en los primeros 30 días (2 h)", "Módulo Capacitación del PIMS", "Pendiente", ""],
        ],
      },
      { t: "pagebreak" },
      { t: "p", text: "Para que el personal comprenda la importancia de la gestión de la privacidad y de su propio aporte al PIMS, y para que acepte las políticas y planes y comprenda las consecuencias de violar las normas de protección de datos personales, se deben aplicar los siguientes métodos de concienciación:" },
      { t: "agent", id: "conc", hint: "Calendario de concienciación" },
      { t: "p", text: "La implementación de capacitación y concienciación está programada de la siguiente forma:" },
      {
        t: "table",
        head: ["Método de concienciación", ...MONTHS_FULL],
        widths: [16, ...MONTHS_FULL.map(() => 7)],
        compactHead: true,
        rows: plan.map(([m, months]) => [m, ...MONTHS_FULL.map((_, i) => (months.includes(i + 1) ? "X" : ""))]),
      },
      { t: "pagebreak" },
      { t: "p", text: "Responsabilidades:" },
      {
        t: "ul",
        items: [
          `El ${r.training} es responsable de coordinar toda la capacitación y concienciación.`,
          `El ${r.training} es el responsable de llevar los registros de toda la capacitación.`,
          `El ${r.dpo} es el responsable de evaluar el logro de los objetivos de capacitación con el indicador «Capacitación completada» del PIMS.`,
          `El ${r.dpo} es el responsable de este plan, archivado en el módulo Documentos del PIMS; esta persona tiene un derecho exclusivo para editar y modificar el documento; este registro se debe guardar por 5 años.`,
        ],
      },
    ],
  };
}

/* ───────────── Apéndice: Formulario para medidas correctivas ───────────── */

export function correctiveForm(ctx: DocContext): DocDef {
  const a = ctx.action!;
  const approved = a.status === "en_curso" || a.status === "cerrada";
  // Antecedentes: otras medidas del mismo indicador registradas antes (por ejemplo, MC-2024-003 para MC-2026-011)
  const similar = ctx.actions.filter((x) => x.kpi === a.kpi && x.id < a.id).map((x) => x.id).sort().reverse();
  // MC-2026-009 (dato inicial de la demo) no guarda las fechas: se usan las de su ficha
  const implemented = a.status === "cerrada" ? (a.implemented ?? "28/09/2026") : "";
  const reviewed = a.effectiveness ? `${a.reviewed ?? "01/11/2026"} · ${a.effectiveness}` : "";
  return {
    id: `mc:${a.id}`,
    title: "Formulario para medidas correctivas",
    kind: "MC",
    clause: "10.2",
    template: "Apendice_Formulario_para_medidas_correctivas_ES.docx",
    orientation: "portrait",
    frontMatter: false,
    heading: "Apéndice: Formulario para medidas correctivas",
    footerTitle: "Procedimiento para medidas correctivas / Apéndice: Formulario para medidas correctivas",
    agentSections: [],
    body: [
      {
        t: "form",
        rows: [
          [{ label: "Medida correctiva nro.", value: a.id, span: 3 }],
          [{ label: "Descripción de la no-conformidad:", value: a.desc, span: 3, minH: 64 }],
          [
            { label: "No-conformidad identificada en:", value: a.where, minH: 48 },
            { label: "Nombre de la persona que identificó la no-conformidad", value: "Agente de Indicadores (revisado por el auditor del PIMS)" },
            { label: "Firma", value: "" },
          ],
          [{ label: "Causa de la no-conformidad:", value: a.cause, span: 3, minH: 56 }],
          [{ label: "Si ya existe una no conformidad similar, indique aquí su Medida correctiva Nro.:", value: similar.length ? similar.join(", ") : "Ninguna", span: 3 }],
          [{ label: "¿Es necesario tomar medidas correctivas? SÍ - NO (marcar con un círculo)", value: a.status === "rechazada" ? "NO" : "SÍ", span: 3 }],
          [{ label: "Medida correctiva a implementar:", value: a.action, span: 3, minH: 64 }],
          [{ label: "¿Quién debe estar informado sobre la medida implementada?:", value: `${ctx.org.roles.dpo} · Agente de Acciones Correctivas (Grupo 6)`, span: 3 }],
          [
            { label: "Aprobado por", value: approved ? `${ctx.org.people.dpo} · ${ctx.org.roles.dpo}` : "" },
            { label: "Fecha límite para la implementación", value: a.due },
            { label: "Persona responsable de la implementación", value: a.owner },
          ],
          [{ label: "Medida correctiva implementada el:", value: implemented, span: 2 }, { label: "Firma", value: "" }],
          [{ label: "Efectividad de la medida implementada revisada el:", value: reviewed, span: 2 }, { label: "Firma", value: "" }],
          [{ label: "Si es necesario realizar cambios al documento, especifíquelos aquí:", value: "", span: 2, minH: 40 }, { label: "Firma", value: "" }],
        ],
      },
    ],
  };
}

export const DOC_BUILDERS: Record<string, (ctx: DocContext) => DocDef> = {
  "informe-9-3": reviewReport,
  "politica-4-1": securityPolicy,
  "plan-capacitacion": trainingPlan,
};

export function buildDoc(id: string, ctx: DocContext): DocDef | null {
  if (id.startsWith("mc:")) {
    const action = ctx.actions.find((a) => a.id === id.slice(3));
    return action ? correctiveForm({ ...ctx, action }) : null;
  }
  if (id.startsWith("tpl:")) return ctx.templates?.[id] ?? null;
  return DOC_BUILDERS[id]?.(ctx) ?? null;
}
