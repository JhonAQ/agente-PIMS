// Modelo de documento propio: recreación de las plantillas del curso (Advisera / ISO 27001
// adaptadas a ISO/IEC 27701:2025). No se usa el .docx original: cada plantilla se describe
// con bloques y se dibuja en pantalla, se imprime a PDF o se exporta a .docx con la misma estructura.

export interface Organization {
  name: string;
  shortName: string;
  /** Logo como data URL (png/jpg/svg); vacío = se muestra el marcador de la plantilla */
  logo: string;
  /** Patrón del código de documentos: {tipo} {año} {n} */
  codePattern: string;
  confidentiality: string;
  roles: {
    topManagement: string; // [alta dirección]
    dpo: string; // responsable del PIMS / Oficial de Protección de Datos
    security: string; // responsable de seguridad de la información
    training: string; // responsable de capacitación
  };
  people: {
    dpo: string; // nombre de quien firma como DPO
  };
}

export interface HistoryEntry {
  date: string;
  version: string;
  author: string;
  description: string;
}

export interface DocMeta {
  code: string;
  version: string;
  date: string;
  createdBy: string;
  approvedBy: string;
  validUntil: string;
  owner: string;
  history: HistoryEntry[];
}

export type Block =
  | { t: "h1"; n: string; text: string }
  | { t: "h2"; n: string; text: string }
  | { t: "p"; text: string; small?: boolean }
  | { t: "ul"; items: string[] }
  /** Sección que redacta el agente; vacía muestra la marca de pendiente */
  | { t: "agent"; id: string; hint: string; evidence?: { k: string; label: string }[] }
  | { t: "table"; head: string[]; rows: string[][]; widths?: number[]; caption?: string; compactHead?: boolean }
  /** Tabla de formulario: filas de celdas con etiqueta y valor (Formulario para medidas correctivas) */
  | { t: "form"; rows: { label: string; value?: string; span?: number; minH?: number }[][] }
  | { t: "signature"; role: string; name: string }
  | { t: "pagebreak" };

export interface DocDef {
  id: string;
  /** Título que se ve en la portada y en el pie de página */
  title: string;
  /** Tipo para el código del documento (RD, POL, PLC, MC) */
  kind: string;
  clause: string;
  template: string;
  orientation: "portrait" | "landscape";
  /** Portada con logo + tabla de control, y página de historial + índice (Plantilla en blanco) */
  frontMatter: boolean;
  /** Título interno cuando no hay portada (formularios, plan de capacitación) */
  heading?: string;
  /** Texto del pie, si difiere del título (el formulario lo indica así) */
  footerTitle?: string;
  body: Block[];
  /** Ids de los bloques que redacta el agente, en orden */
  agentSections: { id: string; title: string }[];
}
