import "server-only";
import { hasDb, q } from "./db";

// Persistencia del esquema app (organización, documentos, medidas correctivas, bitácora) con el rol agente_app.

export async function appGet<T>(sql: string, params: unknown[] = []): Promise<T[] | null> {
  if (!hasDb()) return null;
  try {
    return await q<T & Record<string, unknown>>(sql, params, "app");
  } catch {
    return null;
  }
}

export async function appRun(sql: string, params: unknown[] = []): Promise<boolean> {
  if (!hasDb()) return false;
  try {
    await q(sql, params, "app");
    return true;
  } catch (e) {
    console.error("[app]", (e as Error).message);
    return false;
  }
}

export async function logEvent(que: string, quien: string) {
  return appRun("INSERT INTO app.bitacora (que, quien) VALUES ($1, $2)", [que, quien]);
}
