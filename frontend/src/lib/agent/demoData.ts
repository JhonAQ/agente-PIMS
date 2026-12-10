// Datos de demostración (organización simulada UNSA). Se reemplazan por consultas al PIMS
// cuando exista el backend: acciones -> core_auditactionplan, bitácora -> core_securitylog.

export type ActionStatus = "propuesta" | "en_curso" | "cerrada" | "rechazada";

export interface CorrectiveAction {
  id: string;
  kpi: string;
  title: string;
  desc: string;
  where: string;
  cause: string;
  action: string;
  owner: string;
  due: string;
  status: ActionStatus;
  created: string;
  /** Resultado de la revisión de efectividad (solo acciones cerradas) */
  effectiveness?: string;
  /** Fecha en que se implementó (dd/mm/aaaa, solo cerradas) */
  implemented?: string;
  /** Fecha de la revisión de efectividad (dd/mm/aaaa) */
  reviewed?: string;
}

export const ACTION_STATUS: Record<ActionStatus, { label: string; tone: "warn" | "accent" | "ok" | "muted" }> = {
  propuesta: { label: "Por aprobar", tone: "warn" },
  en_curso: { label: "En curso", tone: "accent" },
  cerrada: { label: "Cerrada", tone: "ok" },
  rechazada: { label: "Rechazada", tone: "muted" },
};

export const INITIAL_ACTIONS: CorrectiveAction[] = [
  {
    id: "MC-2026-014",
    kpi: "consent_active_rate",
    title: "Consentimientos vencidos en matrícula",
    desc: "El 28,2 % de los consentimientos registrados está vencido o revocado sin reemplazo. La meta institucional es 90 % vigentes.",
    where: "Activo «Sistema académico de matrícula» · módulo Consentimientos",
    cause: "El formulario de matrícula no solicita renovar el consentimiento al cambiar de semestre.",
    action: "Agregar la renovación del consentimiento al flujo de matrícula 2027-I y lanzar una campaña de renovación.",
    owner: "Oficina de Tecnologías de la Información",
    due: "15/01/2027",
    status: "propuesta",
    created: "02/12/2026",
  },
  {
    id: "MC-2026-015",
    kpi: "training_completion_rate",
    title: "Capacitación en privacidad incompleta",
    desc: "Solo el 64 % del personal asignado completó la capacitación en privacidad. La meta es 90 %.",
    where: "Módulo Capacitación · áreas de matrícula y admisión",
    cause: "La capacitación es voluntaria y no tiene fecha límite para el personal nuevo.",
    action: "Hacer obligatoria la capacitación para el personal que trata datos personales, con plazo de 30 días desde el ingreso.",
    owner: "Oficina de Recursos Humanos",
    due: "31/01/2027",
    status: "propuesta",
    created: "02/12/2026",
  },
  {
    id: "MC-2026-016",
    kpi: "documents_current",
    title: "Documentos del PIMS vencidos",
    desc: "El 22 % de los documentos del PIMS superó su fecha de revisión.",
    where: "Módulo Documentos",
    cause: "No hay recordatorio automático de revisión para los propietarios de documentos.",
    action: "Asignar propietario a cada documento y activar avisos 30 días antes de su vencimiento.",
    owner: "Oficial de Protección de Datos",
    due: "28/02/2027",
    status: "propuesta",
    created: "02/12/2026",
  },
  {
    id: "MC-2026-017",
    kpi: "soa_orphan_controls",
    title: "Controles aplicables sin riesgo asociado",
    desc: "Siete controles del Anexo A figuran como aplicables pero no están vinculados a ningún riesgo evaluado.",
    where: "Declaración de aplicabilidad",
    cause: "La declaración de aplicabilidad se actualizó sin revisar la matriz de riesgos.",
    action: "Vincular cada control aplicable a un riesgo o justificar su aplicabilidad.",
    owner: "Responsable de seguridad de la información",
    due: "28/02/2027",
    status: "propuesta",
    created: "02/12/2026",
  },
  {
    id: "MC-2026-011",
    kpi: "arcop_avg_days",
    title: "Respuesta a solicitudes ARCO más lenta",
    desc: "El tiempo promedio de respuesta ARCO subió de 8,4 a 11,2 días (meta: 10 días).",
    where: "Módulo Derechos ARCO",
    cause: "Una sola persona atiende las solicitudes y no hay reemplazo en vacaciones.",
    action: "Designar un segundo responsable y una plantilla de respuesta por tipo de derecho.",
    owner: "Secretaría General",
    due: "20/12/2026",
    status: "en_curso",
    created: "04/10/2026",
  },
  {
    id: "MC-2026-009",
    kpi: "security_failed_logins_30d",
    title: "Accesos fallidos al PIMS",
    desc: "Seis accesos fallidos en 30 días, con intentos repetidos sobre la misma cuenta.",
    where: "Bitácora del PIMS",
    cause: "No había bloqueo de cuenta tras intentos fallidos.",
    action: "Bloquear la cuenta tras cinco intentos fallidos y avisar al responsable de seguridad.",
    owner: "Oficina de Tecnologías de la Información",
    due: "30/09/2026",
    status: "cerrada",
    created: "02/08/2026",
    effectiveness: "Efectiva: los accesos fallidos bajaron de 6 a 3 por mes (revisado por el agente el 01/11/2026).",
  },
];

export type DocStatus = "borrador" | "vacio" | "publicado";

export interface PimsDoc {
  id: string;
  name: string;
  clause: string;
  template: string;
  fills: string;
  status: DocStatus;
  updated: string;
}

export const DOCS: PimsDoc[] = [
  {
    id: "informe-9-3",
    name: "Informe de revisión por la dirección · diciembre 2026",
    clause: "9.3",
    template: "Plantilla_en_blanco.docx",
    fills: "Estado de los objetivos, tendencias, causas y decisiones",
    status: "vacio",
    updated: "—",
  },
  {
    id: "politica-4-1",
    name: "Política de seguridad · §4.1 Objetivos y medición",
    clause: "6.2",
    template: "Politica_de_seguridad_de_la_informacion_ES.docx",
    fills: "Los 20 objetivos con su meta, método de medición y responsable",
    status: "vacio",
    updated: "—",
  },
  {
    id: "plan-capacitacion",
    name: "Plan de capacitación y concienciación 2027",
    clause: "7.2–7.3",
    template: "Plan_de_capacitacion_y_concienciacion_ES.docx",
    fills: "Áreas prioritarias y calendario según indicadores e incidentes",
    status: "vacio",
    updated: "—",
  },
];

export interface LogEntry {
  when: string;
  what: string;
  who: string;
}

export const INITIAL_LOG: LogEntry[] = [
  { when: "02/12/2026 03:01", what: "Alerta: consentimientos vigentes bajo el umbral de 75 %", who: "Agente · automático" },
  { when: "01/12/2026 03:00", what: "Cálculo mensual de los 20 indicadores", who: "Agente · programado" },
  { when: "01/11/2026 03:00", what: "Foto mensual de noviembre guardada", who: "Agente · aprobado por DPO" },
  { when: "01/11/2026 03:00", what: "Revisión de efectividad MC-2026-009: efectiva", who: "Agente · programado" },
];
