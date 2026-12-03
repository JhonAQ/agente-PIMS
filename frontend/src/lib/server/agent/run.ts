import "server-only";
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import type { AgentEvent } from "@/lib/agent/events";
import { DEMO_PROMPT, DEMO_SCRIPT, DOC_SCRIPTS, quickScript } from "@/lib/agent/demoRun";
import { buildDoc, DEFAULT_ORG } from "@/lib/docs/templates";
import { KPIS, evaluateList } from "@/lib/indicadores/catalog";
import { INITIAL_ACTIONS } from "@/lib/agent/demoData";
import type { Organization } from "@/lib/docs/types";
import { DECLARATIONS, argSummary, runTool, toolKind } from "./tools";
import { logEvent } from "@/lib/server/app";
import { getTemplate } from "@/lib/server/records";

export interface AgentRequest {
  prompt: string;
  view?: string;
  /** Documento que el agente debe redactar (modo documento) */
  docId?: string;
  org?: Organization;
  history?: { role: "user" | "model"; text: string }[];
  /** Documento que el usuario tiene abierto (solo lectura, para preguntas sobre él) */
  openDoc?: { title: string; sections: Record<string, string> };
}

const MODELS = [process.env.GEMINI_AGENT_MODEL, "gemini-3-flash-preview", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].filter(Boolean) as string[];
const keys = () => [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_BACKUP].filter(Boolean) as string[];

/** Enmascara datos personales que el usuario pudiera escribir en su pregunta (Anexo 05) */
export function maskPII(text: string): { text: string; masked: number } {
  let masked = 0;
  const rep = (re: RegExp, tag: string) => {
    text = text.replace(re, () => {
      masked++;
      return tag;
    });
  };
  rep(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[correo]");
  rep(/\b\d{8}\b/g, "[DNI]");
  rep(/(?:\+?51\s?)?\b9\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g, "[teléfono]");
  return { text, masked };
}

const today = () => new Date().toLocaleDateString("es-PE", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Lima" });

function systemPrompt(req: AgentRequest, org: Organization, sections?: { id: string; title: string }[], docTitle?: string) {
  const base = `Eres el Agente de Indicadores del sistema de gestión de privacidad de la información (PIMS) de ${org.name} (${org.shortName}).
Mides el desempeño del PIMS según ISO/IEC 27701:2025 (cláusulas 9.1 seguimiento y medición, 9.3 revisión por la dirección y 10.2 no conformidad y acción correctiva) y la Ley N.° 29733 de Protección de Datos Personales del Perú.
Hoy es ${today()}. El usuario es el ${org.roles.dpo} (${org.people.dpo}).

Reglas:
- Toda cifra que menciones debe salir de una herramienta. Nunca inventes datos. Si una herramienta falla, dilo.
- Antes de cada llamada a herramienta escribe UNA frase corta en español que diga qué vas a verificar y por qué (se muestra como tu razonamiento).
- Trabajas solo con agregados. Nunca pidas ni muestres nombres, DNI, correos ni teléfonos de titulares.
- No escribes nada en el PIMS por tu cuenta: proponer_medida_correctiva solo deja una propuesta que una persona aprueba.
- Responde en español, breve y claro, para alguien que decide. Usa **negritas** para las cifras clave. Máximo 120 palabras salvo que pidan más. Sin tablas largas.
- Cuando propongas una medida correctiva, menciona su código y que espera aprobación.
- Si te preguntan algo fuera del PIMS, responde que solo trabajas con los indicadores del PIMS.`;
  if (!sections) {
    const open = req.openDoc;
    const text = open ? Object.values(open.sections).join("\n\n").slice(0, 6000) : "";
    return (
      base +
      `\n\nEl usuario está en la pantalla «${req.view ?? "resumen"}».` +
      (open ? `\nTiene abierto el documento «${open.title}». ${text ? `Texto redactado hasta ahora:\n"""\n${text}\n"""` : "Todavía no tiene secciones redactadas."}` : "")
    );
  }
  return (
    base +
    `

MODO DOCUMENTO: estás redactando «${docTitle}» sobre ${req.docId?.startsWith("tpl:") ? "una plantilla que subió el usuario. Relaciona cada sección con los indicadores del PIMS que correspondan; si una sección no tiene relación con los indicadores, redáctala de forma general y coherente con la ISO/IEC 27701 y la Ley 29733" : "la plantilla del curso"}. Debes:
1. Consultar los datos con las herramientas (indicadores, desgloses, tendencias, cruces y medidas correctivas) antes de escribir.
2. Llamar a rellenar_plantilla con TODAS estas secciones (id: título), en este orden. Puedes llamarla varias veces con grupos de secciones:
${sections.map((s) => `   - ${s.id}: ${s.title}`).join("\n")}
3. Redactar cada sección en tono formal e impersonal, entre 50 y 110 palabras, con las cifras reales. Sin títulos ni viñetas dentro del texto. No repitas la tabla de indicadores: el documento ya la incluye.
4. Si un indicador crítico no tiene una medida correctiva abierta, propón como máximo una con proponer_medida_correctiva.
5. Termina con una respuesta corta al usuario: lo más importante para la dirección y qué debe revisar.`
  );
}

function scriptFor(req: AgentRequest): [number, AgentEvent][] {
  if (req.docId === "informe-9-3" || req.prompt === DEMO_PROMPT) return DEMO_SCRIPT;
  if (req.docId && DOC_SCRIPTS[req.docId]) return DOC_SCRIPTS[req.docId].script;
  if (req.docId?.startsWith("tpl:")) return [];
  return quickScript(req.prompt);
}

const KNOWN = new Set(DECLARATIONS.map((d) => d.name!));
const clean = (t: string) => t.replace(/<\|[^>\n]*\|?>?/g, "").replace(/\n{3,}/g, "\n\n").trim();

/** Ejecuta el agente y emite el contrato de eventos (el mismo que consume la interfaz) */
export async function runAgent(req: AgentRequest, emit: (ev: AgentEvent) => void, signal?: AbortSignal) {
  const org = { ...DEFAULT_ORG, ...(req.org ?? {}) };
  const tpl = req.docId?.startsWith("tpl:") ? await getTemplate(req.docId) : null;
  const doc = req.docId ? buildDoc(req.docId, { org, kpis: evaluateList(KPIS), actions: INITIAL_ACTIONS, templates: tpl ? { [req.docId]: tpl } : {} }) : null;
  const sections = doc?.agentSections;
  const { text: prompt, masked } = maskPII(req.prompt);
  if (masked) emit({ type: "notice", text: `Se ocultaron ${masked} datos personales de tu mensaje antes de enviarlo al modelo (Anexo 05).` });

  const contents: Content[] = [
    ...(req.history ?? []).slice(-6).map((h) => ({ role: h.role, parts: [{ text: maskPII(h.text).text }] })),
    { role: "user", parts: [{ text: prompt }] },
  ];
  const config = (model: string) => ({
    systemInstruction: systemPrompt(req, org, sections, doc?.title),
    tools: [{ functionDeclarations: DECLARATIONS }],
    temperature: 0.3,
    ...(model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel: "low" as never } } : {}),
  });

  let pinned: { client: GoogleGenAI; model: string } | null = null;
  let model = "";
  const call = async () => {
    if (pinned) {
      try {
        return await pinned.client.models.generateContent({ model: pinned.model, contents, config: config(pinned.model) });
      } catch (e) {
        if (signal?.aborted) throw e;
        pinned = null;
      }
    }
    let last: unknown;
    for (const m of MODELS)
      for (const k of keys()) {
        try {
          const client = new GoogleGenAI({ apiKey: k });
          const r = await client.models.generateContent({ model: m, contents, config: config(m) });
          pinned = { client, model: m };
          model = m;
          return r;
        } catch (e) {
          last = e;
          if (signal?.aborted) throw e;
        }
      }
    throw last;
  };

  let seq = 0;
  const filled = new Set<string>();
  let answered = false;
  try {
    if (!keys().length) throw new Error("Sin GEMINI_API_KEY");
    for (let step = 0; step < 14 && !signal?.aborted; step++) {
      const r = await call();
      const content = r.candidates?.[0]?.content;
      const parts: Part[] = content?.parts ?? [];
      const calls = parts.filter((p) => p.functionCall);
      const text = clean(parts.filter((p) => p.text && !p.thought).map((p) => p.text).join(""));
      contents.push({ role: "model", parts });

      if (!calls.length) {
        emit({ type: "answer", text: text || "Listo." });
        answered = true;
        break;
      }
      if (text) emit({ type: "thinking", text });

      const responses: Part[] = [];
      for (const p of calls) {
        const fc = p.functionCall!;
        const args = (fc.args ?? {}) as Record<string, unknown>;
        // Nombre de herramienta inexistente: se corrige con el modelo sin mostrarlo en el panel
        if (!KNOWN.has(fc.name ?? "")) {
          responses.push({ functionResponse: { id: fc.id, name: fc.name ?? "desconocida", response: { error: `No existe la herramienta ${fc.name}. Usa una de: ${[...KNOWN].join(", ")}` } } });
          continue;
        }
        const id = `g${++seq}`;
        emit({ type: "tool_start", id, name: fc.name!, args: argSummary(fc.name!, args), kind: toolKind(fc.name!) });
        const t = Date.now();
        let res;
        try {
          res = await runTool(fc.name!, args, { emit, docId: req.docId, docSections: sections, filled });
        } catch (e) {
          res = { lines: [`Error: ${(e as Error).message.slice(0, 90)}`], data: { error: (e as Error).message } };
        }
        emit({ type: "tool_end", id, ms: res.ms ?? Date.now() - t, lines: res.lines });
        responses.push({ functionResponse: { id: fc.id, name: fc.name!, response: { output: res.data } } });
      }
      contents.push({ role: "user", parts: responses });
    }
    if (!answered) emit({ type: "answer", text: "Terminé de revisar los datos. Si necesitas más detalle, pregúntame por un indicador en particular." });
    await logEvent(req.docId ? `Redactó el borrador de «${doc?.title}» con ${model}` : `Respondió una consulta con ${model}`, "Agente de Indicadores");
  } catch (e) {
    if (signal?.aborted) return;
    // Plan B: guion de demostración, avisando que no hay modelo disponible
    const msg = (e as Error).message ?? "";
    const why = /429|quota|RESOURCE_EXHAUSTED/i.test(msg) ? "se agotó la cuota gratuita de Gemini" : /503|UNAVAILABLE|overloaded/i.test(msg) ? "Gemini está saturado" : "no se pudo contactar a Gemini";
    const script = scriptFor(req);
    if (!script.length) {
      emit({ type: "notice", text: `No puedo redactar esta plantilla ahora: ${why}.` });
      emit({ type: "answer", text: "No pude redactar la plantilla porque el modelo no está disponible. Inténtalo de nuevo en un minuto; los indicadores siguen disponibles en la pantalla." });
      return;
    }
    emit({ type: "notice", text: `Modo demostración: ${why}. Muestro una ejecución grabada con los mismos datos.` });
    for (const [delay, ev] of script) {
      if (signal?.aborted) return;
      if (ev.type === "done") break;
      await new Promise((r) => setTimeout(r, Math.min(delay, 900)));
      emit(ev.type === "doc_section" && req.docId ? { ...ev, docId: req.docId } : ev);
    }
  }
}
