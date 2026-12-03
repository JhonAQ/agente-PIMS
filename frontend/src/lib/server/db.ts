import "server-only";
import { Pool, type QueryResultRow } from "pg";

// Dos conexiones con privilegios distintos (mínimo privilegio):
//  - ro: rol agente_ro, solo lectura y sin columnas con datos personales. La usan las herramientas del LLM.
//  - app: rol agente_app, para guardar organización, documentos, medidas y la foto mensual.

const g = globalThis as unknown as { __pimsPools?: { ro?: Pool; app?: Pool } };
g.__pimsPools ??= {};

function pool(kind: "ro" | "app"): Pool | null {
  const url = kind === "ro" ? process.env.DATABASE_URL : process.env.DATABASE_URL_APP || process.env.DATABASE_URL;
  if (!url || url.includes("example.invalid")) return null;
  if (!g.__pimsPools![kind]) {
    g.__pimsPools![kind] = new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 4, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 6_000 });
    g.__pimsPools![kind]!.on("error", () => {});
  }
  return g.__pimsPools![kind]!;
}

export const hasDb = () => !!pool("ro");

export async function q<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], kind: "ro" | "app" = "ro"): Promise<T[]> {
  const p = pool(kind);
  if (!p) throw new Error("Sin conexión a la base del PIMS (DATABASE_URL no configurada)");
  const r = await p.query<T>(sql, params);
  return r.rows;
}

/** Ejecuta y mide (para mostrar los ms en el panel del agente) */
export async function timed<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = []): Promise<{ rows: T[]; ms: number }> {
  const t = Date.now();
  const rows = await q<T>(sql, params);
  return { rows, ms: Date.now() - t };
}
