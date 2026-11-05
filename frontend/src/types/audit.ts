// src/types/audit.ts
// Tipos compartidos entre el backend y el frontend

export type Gravedad = "LEVE" | "GRAVE" | "MUY GRAVE" | "NINGUNA";
export type Dictamen =
  | "CONFORME"
  | "CONFORME CON SALVEDADES"
  | "NO CONFORME";

export interface Hallazgo {
  controlId: string;
  controlIso27701?: string;   // Ej: A.7.4.7, A.7.4.8, A.7.2.3, A.7.5.2
  principio: string;
  condicion: string;
  criterio: string;
  gravedad: Gravedad;
  tipificacion: string;
  sancionUIT: string;
  sancionSoles: string;
  recomendacion: string;
  filasEvidencia?: string[]; // IDs de filas o códigos de activo involucrados
}

export interface SqlEvidencia {
  consultaId: string;
  titulo: string;
  sqlEjecutado: string;
  registrosAfectados: number;
  alertaDetectada: string;
  filasAuditadas: Record<string, unknown>[];
}

export interface TrazabilidadAuditoriaBD {
  fuenteDatos: string;
  esquema: string;
  modoConexion: "POSTGRESQL_LIVE" | "EMBEDDED_DEMO_G8";
  consultasEjecutadas: SqlEvidencia[];
  payloadSanitizadoAnexo05: Record<string, unknown>;
  hashEvidenciaSha256: string;
  timestamp: string;
  resumenConteo: {
    activosAuditados: number;
    consentimientosAuditados: number;
    operacionesAuditadas: number;
    evaluacionesAuditadas: number;
  };
}

export interface ResultadoAuditoria {
  metadatos: {
    estandarEvaluado: string;
    fechaEjecucion: string;
    unidadEvaluadora: string;
    documentoAuditado: string;
    modoContexto: "LPDP_GENERAL" | "UNSA";
    origenAuditoria?: "DOCUMENTO" | "BASE_DE_DATOS_SQL";
  };
  scoreCumplimiento: number;         // 0-100
  dictamen: Dictamen;
  totalHallazgos: number;
  hallazgos: Hallazgo[];
  analisisGemini?: string;           // Análisis cualitativo adicional del LLM
  sancionTotalEstimadaUIT: string;
  sancionTotalEstimadaSoles: string;
  trazabilidadBD?: TrazabilidadAuditoriaBD;
  controlesIso27701Auditados?: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  includeUnsaContext?: boolean;
}

export interface AuditRequest {
  text?: string;          // Texto de política directo
  fileName?: string;      // Nombre del archivo subido (para metadatos)
  includeUnsaContext?: boolean;
  runGeminiAnalysis?: boolean;
}

export interface KnowledgeStatus {
  lpdpDocuments: string[];
  unsaDocuments: string[];
  unsaContextEnabled: boolean;
}
