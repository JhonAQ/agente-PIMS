import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, type Content, type Part } from "@google/genai";
import type { AgentEvent } from "@/lib/agent/events";
import { ANALYSIS_PROMPT, DEMO_PROMPT, DEMO_SCRIPT, DOC_SCRIPTS, quickScript } from "@/lib/agent/demoRun";
import { runAnalysis } from "./analysis";
import { buildDoc, DEFAULT_ORG } from "@/lib/docs/templates";
import { KPIS, evaluateList } from "@/lib/indicadores/catalog";
import { INITIAL_ACTIONS } from "@/lib/agent/demoData";
import type { Organization } from "@/lib/docs/types";
import { DECLARATIONS, argSummary, runTool, toolKind } from "./tools";
import { logEvent } from "@/lib/server/app";
import { getTemplate } from "@/lib/server/records";
import { rowsAfter, sectionMs } from "@/lib/docs/fill";

export interface AgentRequest {
  prompt: string;
  view?: string;
  /** Documento que el agente debe redactar (modo documento) */
  docId?: string;
  org?: Organization;
  history?: { role: "user" | "model"; text: string }[];
  /** Documento que el usuario tiene abierto (solo lectura, para preguntas sobre él) */
  openDoc?: { id?: string; title: string; sections: Record<string, string> };
}

// Proveedor principal: Claude. Sonnet 5.5 sin razonamiento entre herramientas fue el más rápido y estable en las
// pruebas (~11 s por paso de redacción, frente a 16-36 s de Opus 5.5). Respaldo: Opus 5.5, luego Gemini y el guion grabado.
const CLAUDE_MODELS = [...new Set([process.env.ANTHROPIC_MODEL, "claude-sonnet-5-5", "claude-opus-5-5"].filter(Boolean) as string[])];
/** Sonnet 5.5 acepta apagar el razonamiento; en Opus 5.5 siempre está activo y se controla con el esfuerzo */
const thinkingFor = (model: string): Anthropic.ThinkingConfigParam | undefined => (model.startsWith("claude-sonnet-5-5") ? { type: "between_tools" } : undefined);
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

function systemPrompt(req: AgentRequest, org: Organization, sections?: { id: string; title: string }[], docTitle?: string, editSections?: { id: string; title: string }[]) {
  const base = `Eres el Agente de Indicadores del sistema de gestión de privacidad de la información (PIMS) de ${org.name} (${org.shortName}).
Mides el desempeño del PIMS según ISO/IEC 27701:2025 (cláusulas 9.1 seguimiento y medición, 9.3 revisión por la dirección y 10.2 no conformidad y acción correctiva) y la Ley N.° 29733 de Protección de Datos Personales del Perú.
Hoy es ${today()}. El usuario es el ${org.roles.dpo} (${org.people.dpo}).

Fuentes de datos:
- GESTITEL (unsa.27k.pe) es el PIMS común del curso: ahí trabajan y cargan sus registros todos los agentes del macrogrupo B (riesgos, documentos, auditoría, incidentes, datos y procesos, acciones correctivas, consentimiento). Lo lees por su API REST con gestitel_indicadores (estado actual) y gestitel_registros (causa). Para el estado actual usa SIEMPRE GESTITEL primero y di que la cifra viene de GESTITEL.
- La base histórica del grupo (consultar_indicadores, ver_tendencia, detalle_indicador, cruzar_indicadores) guarda fotos mensuales desde 2023: úsala para tendencias e historia, aclarando que es la serie histórica.
- Las medidas correctivas que propones quedan para que el Agente de Acciones Correctivas (Grupo 6) les dé seguimiento.

Reglas:
- Toda cifra que menciones debe salir de una herramienta. Nunca inventes datos. Si una herramienta falla, dilo.
- Antes de cada llamada a herramienta escribe UNA frase corta en español que diga qué vas a verificar y por qué (se muestra como tu razonamiento).
- Trabajas solo con agregados. Nunca pidas ni muestres nombres, DNI, correos ni teléfonos de titulares.
- No escribes nada en el PIMS por tu cuenta: proponer_medida_correctiva solo deja una propuesta que una persona aprueba.
- Usa pocas herramientas: las justas para responder con datos (normalmente 1 a 3).
- Responde en español, breve y claro, para alguien que decide. Usa **negritas** para las cifras clave. Máximo 120 palabras salvo que pidan más. Sin tablas largas.
- Cuando propongas una medida correctiva, menciona su código y que espera aprobación.
- Si te preguntan algo fuera del PIMS, responde que solo trabajas con los indicadores del PIMS.`;
  if (!sections) {
    const open = req.openDoc;
    const list = (editSections ?? []).map((s) => `- ${s.id} (${s.title}): ${open?.sections[s.id] ? `"""${open.sections[s.id]}"""` : "(sin redactar)"}`).join("\n").slice(0, 9000);
    return (
      base +
      `\n\nEl usuario está en la pantalla «${req.view ?? "resumen"}».` +
      (open
        ? `\nTiene abierto el documento «${open.title}». Sus secciones (id, título y texto actual):\n${list}\nSi pide cambiar, acortar, ampliar o reescribir una sección, llama a rellenar_plantilla SOLO con esa sección (con su id) y luego confírmalo en una frase, sin pegar el texto en la respuesta. Mantén las cifras: si necesitas otras, consúltalas con las herramientas. No repitas el título de la sección en el texto; si piden una lista, usa una viñeta por línea. Solo puedes escribir esas secciones: el resto (documentos de referencia, tablas, gestión de registros y validez) es fijo de la plantilla o sale de los datos del PIMS; si piden cambiarlo, explica que se edita desde Organización o con el botón Editar.`
        : "")
    );
  }
  return (
    base +
    `

MODO DOCUMENTO: estás redactando «${docTitle}» sobre ${req.docId?.startsWith("tpl:") ? "una plantilla que subió el usuario. Relaciona cada sección con los indicadores del PIMS que correspondan; si una sección no tiene relación con los indicadores, redáctala de forma general y coherente con la ISO/IEC 27701 y la Ley 29733" : "la plantilla del curso"}. Debes:
1. Consultar primero lo esencial: gestitel_indicadores (estado actual en GESTITEL), consultar_indicadores y consultar_medidas_correctivas, y después como máximo 4 herramientas más (detalle_indicador de los indicadores críticos, ver_tendencia o cruzar_indicadores). No pidas el detalle de todos los indicadores: la tabla del documento ya los trae.
2. Llamar a rellenar_plantilla con TODAS estas secciones (id: título), en este orden, en grupos de 2 o 3 secciones por llamada (así el usuario ve el documento llenarse en vivo):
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

interface ToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}
interface ToolResult {
  id: string;
  name: string;
  output: unknown;
  error?: boolean;
}
/** Un proveedor de modelo: da el siguiente paso (texto y llamadas a herramientas) y recibe los resultados */
interface Driver {
  next(): Promise<{ text: string; calls: ToolCall[] }>;
  respond(results: ToolResult[]): void;
  model(): string;
}
type Turn = { role: "user" | "model"; text: string };

/** Pasa las declaraciones de herramientas (formato Gemini) a JSON Schema para Claude */
function toSchema(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(toSchema);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "type" && typeof v === "string" ? v.toLowerCase() : toSchema(v)]));
  return x;
}
const CLAUDE_TOOLS: Anthropic.Tool[] = DECLARATIONS.map((d) => ({
  name: d.name!,
  description: d.description ?? "",
  input_schema: { type: "object", ...(toSchema(d.parameters ?? {}) as object) } as Anthropic.Tool.InputSchema,
}));

function claudeDriver(system: string, history: Turn[], prompt: string, signal?: AbortSignal): Driver {
  const client = new Anthropic({ baseURL: process.env.ANTHROPIC_BASE_URL || undefined, timeout: 90_000, maxRetries: 1 });
  // La conversación debe empezar por el usuario y alternar roles
  const messages: Anthropic.MessageParam[] = [];
  for (const h of [...history, { role: "user" as const, text: prompt }]) {
    const role = h.role === "model" ? "assistant" : "user";
    if (!messages.length && role === "assistant") continue;
    const last = messages[messages.length - 1];
    if (last?.role === role) last.content = `${last.content as string}\n\n${h.text}`;
    else messages.push({ role, content: h.text });
  }
  let pinned = 0;
  return {
    model: () => CLAUDE_MODELS[pinned],
    async next() {
      let last: unknown;
      for (let i = pinned; i < CLAUDE_MODELS.length; i++) {
        try {
          const t0 = Date.now();
          const r = await client.messages.create(
            {
              model: CLAUDE_MODELS[i],
              max_tokens: 16000,
              system,
              tools: CLAUDE_TOOLS,
              messages,
              output_config: { effort: "low" },
              ...(thinkingFor(CLAUDE_MODELS[i]) ? { thinking: thinkingFor(CLAUDE_MODELS[i]) } : {}),
              cache_control: { type: "ephemeral" },
            },
            { signal },
          );
          // Si el modelo declina, se intenta con el siguiente
          if (r.stop_reason === "refusal") {
            last = new Error(`refusal en ${CLAUDE_MODELS[i]}`);
            continue;
          }
          console.info(`[agente] pedido ${CLAUDE_MODELS[i]} → respondió ${r.model} · ${Date.now() - t0} ms · entrada ${r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0) + (r.usage.cache_creation_input_tokens ?? 0)} (caché ${r.usage.cache_read_input_tokens ?? 0}) · salida ${r.usage.output_tokens} · ${r.stop_reason}`);
          pinned = i;
          messages.push({ role: "assistant", content: r.content });
          const text = r.content.map((b) => (b.type === "text" ? b.text : "")).join("");
          const calls = r.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, args: (b.input ?? {}) as Record<string, unknown> }));
          return { text, calls };
        } catch (e) {
          if (signal?.aborted) throw e;
          console.warn(`[agente] ${CLAUDE_MODELS[i]} falló: ${(e as Error).message.slice(0, 200)}`);
          last = e;
        }
      }
      throw last;
    },
    respond(results) {
      messages.push({
        role: "user",
        content: results.map((x) => ({ type: "tool_result" as const, tool_use_id: x.id, content: JSON.stringify(x.output ?? null), is_error: x.error || undefined })),
      });
    },
  };
}

function geminiDriver(system: string, history: Turn[], prompt: string, signal?: AbortSignal): Driver {
  const contents: Content[] = [...history.map((h) => ({ role: h.role, parts: [{ text: h.text }] })), { role: "user", parts: [{ text: prompt }] }];
  const config = (model: string) => ({
    systemInstruction: system,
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
  return {
    model: () => model,
    async next() {
      const r = await call();
      const parts: Part[] = r.candidates?.[0]?.content?.parts ?? [];
      contents.push({ role: "model", parts });
      const text = parts.filter((p) => p.text && !p.thought).map((p) => p.text).join("");
      const calls = parts.filter((p) => p.functionCall).map((p, i) => ({ id: p.functionCall!.id ?? `f${i}`, name: p.functionCall!.name ?? "", args: (p.functionCall!.args ?? {}) as Record<string, unknown> }));
      return { text, calls };
    },
    respond(results) {
      contents.push({ role: "user", parts: results.map((x) => ({ functionResponse: { id: x.id, name: x.name, response: x.error && !x.output ? { error: "falló" } : { output: x.output } } })) });
    },
  };
}

const KNOWN = new Set(DECLARATIONS.map((d) => d.name!));
const clean = (t: string) => t.replace(/<\|[^>\n]*\|?>?/g, "").replace(/\n{3,}/g, "\n\n").trim();

/** Ejecuta el agente y emite el contrato de eventos (el mismo que consume la interfaz) */
export async function runAgent(req: AgentRequest, emit: (ev: AgentEvent) => void, signal?: AbortSignal) {
  if (req.prompt === ANALYSIS_PROMPT) return runAnalysis(emit, signal);
  const org = { ...DEFAULT_ORG, ...(req.org ?? {}) };
  // Documento destino: el que se redacta (docId) o el que está abierto, para ediciones pedidas en el chat
  const editId = !req.docId && req.openDoc?.id && !req.openDoc.id.startsWith("mc:") ? req.openDoc.id : undefined;
  const targetId = req.docId ?? editId;
  const tpl = targetId?.startsWith("tpl:") ? await getTemplate(targetId) : null;
  const doc = targetId ? buildDoc(targetId, { org, kpis: evaluateList(KPIS), actions: INITIAL_ACTIONS, templates: tpl ? { [targetId]: tpl } : {} }) : null;
  const sections = req.docId ? doc?.agentSections : undefined;
  const editSections = editId ? doc?.agentSections : undefined;
  const { text: prompt, masked } = maskPII(req.prompt);
  if (masked) emit({ type: "notice", text: `Se ocultaron ${masked} datos personales de tu mensaje antes de enviarlo al modelo (Anexo 05).` });

  const system = systemPrompt(req, org, sections, doc?.title, editSections);
  const history = (req.history ?? []).slice(-6).map((h) => ({ role: h.role, text: maskPII(h.text).text }));
  const drivers: (() => Driver)[] = [];
  if (process.env.ANTHROPIC_API_KEY) drivers.push(() => claudeDriver(system, history, prompt, signal));
  if (keys().length) drivers.push(() => geminiDriver(system, history, prompt, signal));

  let seq = 0;
  const filled = new Set<string>();
  try {
    if (!drivers.length) throw new Error("Sin claves de modelo");
    let lastErr: unknown;
    for (const make of drivers) {
      const d = make();
      try {
        let answered = false;
        for (let step = 0; step < 14 && !signal?.aborted; step++) {
          const { text, calls } = await d.next();
          if (!calls.length) {
            emit({ type: "answer", text: clean(text) || "Listo." });
            answered = true;
            break;
          }
          if (clean(text)) emit({ type: "thinking", text: clean(text) });
          const results: ToolResult[] = [];
          for (const c of calls) {
            // Nombre de herramienta inexistente: se corrige con el modelo sin mostrarlo en el panel
            if (!KNOWN.has(c.name)) {
              results.push({ id: c.id, name: c.name, output: { error: `No existe la herramienta ${c.name}. Usa una de: ${[...KNOWN].join(", ")}` }, error: true });
              continue;
            }
            const id = `g${++seq}`;
            emit({ type: "tool_start", id, name: c.name, args: argSummary(c.name, c.args), kind: toolKind(c.name) });
            const t = Date.now();
            let res;
            let error = false;
            try {
              res = await runTool(c.name, c.args, { emit, docId: targetId, docSections: sections ?? editSections, filled, edit: !!editId, rowsAfter: doc ? rowsAfter(doc) : undefined });
            } catch (e) {
              error = true;
              res = { lines: [`Error: ${(e as Error).message.slice(0, 90)}`], data: { error: (e as Error).message } };
            }
            emit({ type: "tool_end", id, ms: res.ms ?? Date.now() - t, lines: res.lines });
            results.push({ id: c.id, name: c.name, output: res.data, error });
          }
          d.respond(results);
        }
        if (!answered && !signal?.aborted) emit({ type: "answer", text: "Terminé de revisar los datos. Si necesitas más detalle, pregúntame por un indicador en particular." });
        await logEvent(req.docId ? `Redactó el borrador de «${doc?.title}» con ${d.model()}` : `Respondió una consulta con ${d.model()}`, "Agente de Indicadores");
        return;
      } catch (e) {
        if (signal?.aborted) throw e;
        lastErr = e;
        // Si ya se mostró algo en el panel no se reinicia con otro proveedor: pasa al plan B
        if (seq > 0 || filled.size) throw e;
      }
    }
    throw lastErr;
  } catch (e) {
    if (signal?.aborted) return;
    // Plan B: guion de demostración, avisando que no hay modelo disponible
    const msg = (e as Error).message ?? "";
    const status = (e as { status?: number }).status;
    const why = status === 429 || status === 402 || /429|quota|RESOURCE_EXHAUSTED|credit/i.test(msg) ? "se agotó la cuota o los créditos del modelo" : status === 529 || /503|UNAVAILABLE|overloaded/i.test(msg) ? "el modelo está saturado" : "no se pudo contactar al modelo";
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
      // El guion también respeta el ritmo de escritura en vivo
      if (ev.type === "doc_section") await new Promise((r) => setTimeout(r, Math.min(9000, sectionMs(ev.text, doc ? rowsAfter(doc)[ev.sectionId] : 0))));
    }
  }
}
