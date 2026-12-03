// Acceso simple para la demostración: un solo usuario y contraseña definidos en el entorno
// (DEMO_USER, DEMO_PASS). La sesión es una cookie firmada con HMAC que vence en 12 horas.
// Sin DEMO_USER/DEMO_PASS el sitio queda abierto (desarrollo local).

export const COOKIE = "pims_sesion";
const TTL = 12 * 60 * 60 * 1000;

export const authEnabled = () => Boolean(process.env.DEMO_USER && process.env.DEMO_PASS);

const secret = () => process.env.AUTH_SECRET || `${process.env.DEMO_USER}:${process.env.DEMO_PASS}:pims`;

async function sign(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return Buffer.from(mac).toString("base64url");
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function createToken(): Promise<{ value: string; maxAge: number }> {
  const exp = String(Date.now() + TTL);
  return { value: `${exp}.${await sign(exp)}`, maxAge: TTL / 1000 };
}

export async function validToken(token?: string): Promise<boolean> {
  if (!token) return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  return same(mac, await sign(exp));
}

export async function checkCredentials(user: string, pass: string): Promise<boolean> {
  // Se comparan las firmas para que la comparación tarde lo mismo acierte o no
  const [a, b] = await Promise.all([sign(`${user}\n${pass}`), sign(`${process.env.DEMO_USER}\n${process.env.DEMO_PASS}`)]);
  return same(a, b);
}
