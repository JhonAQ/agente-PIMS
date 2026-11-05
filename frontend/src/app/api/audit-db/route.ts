// src/app/api/audit-db/route.ts
// Endpoint pericial de auditoría directa sobre la base de datos PostgreSQL (GESTITEL PIMS)
// Enfoque Neuro-Simbólico: Símbolos primero (SQL), LLM al final (Minimización Anexo 05)

import { NextResponse } from "next/server";
import { executeDatabaseAudit } from "@/lib/kpiEngine";
import { sanitizeAuditData } from "@/lib/sanitizer";
import { generateDatabaseAuditExecutiveSummary } from "@/lib/gemini";

export async function POST(req: Request) {
  try {
    let runGemini = true;
    try {
      const body = await req.json();
      if (typeof body.runGemini === "boolean") {
        runGemini = body.runGemini;
      }
    } catch {
      // Sin cuerpo o JSON vacío, valores por defecto
    }

    // 1. Fase Determinista (SQL y Reglas): Ejecuta las 3 consultas oficiales
    const kpiOutput = await executeDatabaseAudit();

    // 2. Fase de Minimización de Datos (Anexo 05): Sanitiza la evidencia
    const { sanitizedPayload, trazabilidad } = sanitizeAuditData(kpiOutput);

    // 3. Fase Generativa (LLM al Final): Gemini interpreta el JSON anónimo
    let analisisGemini: string | undefined = undefined;
    if (runGemini) {
      try {
        analisisGemini = await generateDatabaseAuditExecutiveSummary(sanitizedPayload);
      } catch (geminiError) {
        console.warn("Error en generación con Gemini, continuando con dictamen estructurado:", geminiError);
      }
    }

    // 4. Retorno consolidado del Papel de Trabajo con Trazabilidad Completa
    const resultadoFinal = {
      ...kpiOutput.resultado,
      analisisGemini,
      trazabilidadBD: trazabilidad,
    };

    return NextResponse.json(resultadoFinal);
  } catch (err: unknown) {
    console.error("Error en /api/audit-db:", err);
    return NextResponse.json(
      { error: "Error al ejecutar la auditoría de base de datos: " + String(err) },
      { status: 500 }
    );
  }
}
