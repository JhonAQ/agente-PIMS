import { cookies } from "next/headers";
import { COOKIE, checkCredentials, createToken } from "@/lib/auth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { user?: string; pass?: string } | null;
  const ok = await checkCredentials(String(body?.user ?? ""), String(body?.pass ?? ""));
  if (!ok) {
    await new Promise((r) => setTimeout(r, 600)); // frena los intentos repetidos
    return Response.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
  }
  const t = await createToken();
  (await cookies()).set(COOKIE, t.value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: t.maxAge });
  return Response.json({ ok: true });
}
